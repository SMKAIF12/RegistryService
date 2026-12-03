"use client";

import type { CallerContext, RegistryApi } from "../api";
import { ERRORS, RegistryError, type ErrorName } from "../errors";
import type {
  Alias, AuditAction, AuditEvent, ChangeEvent, Entry, EventType, Kind, Page, RegistryCapabilities,
  Release, Ref, ValidationIssue, Version, VersionState, VersionSummary,
} from "../types";
import { canonical, correlationId, uuidFrom } from "./hash";
import { closureOf, compareSemver, computeDigest, dependentsOf, findEntry, findVersion, holdsOf, manifestDigestOf, releaseItemOf } from "./logic";
import { commit, getDb, getSettings, referencesOf, type MockDb } from "./store";

const NAME = /^[a-z][a-z0-9._-]{0,127}$/;
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const LABEL = /^[a-z0-9][a-z0-9._-]{0,62}(=[a-z0-9._-]{1,62})?$/;
const DIGEST = /^sha256:[0-9a-f]{64}$/;
const ENVS = ["dev", "test", "stg", "prod"];
const EDITABLE: VersionState[] = ["DRAFT", "VALIDATED", "APPROVED"];
const SPEC_BYTES = 256 * 1024;
const RELEASE_MAX = 200;
const AUDIT_CURSOR_MS = 15 * 60 * 1000;

type Need = "read" | "author" | "approve" | "publish" | "admin" | "revokeRelease" | "resolve" | "audit";

function fail(name: ErrorName, details?: Record<string, unknown>): never {
  const error = ERRORS[name];
  throw new RegistryError(error.http, { errorCode: error.code, message: error.message, ...(details && Object.keys(details).length ? { details } : {}), correlationId: correlationId() });
}

function fieldError(field: string, message: string): never {
  return fail("VALIDATION_FAILED", { fields: [{ field, message }] });
}

const now = () => new Date().toISOString();
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const summary = (version: Version): VersionSummary => {
  const { spec: _spec, ...rest } = version;
  void _spec;
  return rest;
};
const page = <T,>(items: T[], query: { page?: number; limit?: number } = {}, max = 100): Page<T> => {
  const limit = Math.min(Math.max(query.limit ?? 20, 1), max);
  const current = Math.max(query.page ?? 1, 1);
  return { items: items.slice((current - 1) * limit, current * limit), page: current, limit, total: items.length };
};

/* ── Body checks (what POST …/validations does) ─────────────────────────── */

function refIssues(path: string, value: unknown): ValidationIssue[] {
  const ref = value as { name?: unknown; version?: unknown } | undefined;
  if (!ref || typeof ref !== "object") return [{ code: "SPEC_INVALID", path, message: "Choose a name and an exact version." }];
  const issues: ValidationIssue[] = [];
  if (typeof ref.name !== "string" || !NAME.test(ref.name)) issues.push({ code: "SPEC_INVALID", path: `${path}.name`, message: "Use a lowercase name that starts with a letter." });
  if (typeof ref.version !== "string" || !SEMVER.test(ref.version)) issues.push({ code: "SPEC_INVALID", path: `${path}.version`, message: "Use an exact version such as 1.0.0." });
  return issues;
}

function unknownFields(spec: Record<string, unknown>, allowed: string[]): ValidationIssue[] {
  return Object.keys(spec).filter((key) => !allowed.includes(key)).map((key) => ({ code: "SPEC_INVALID" as const, path: key, message: `Unknown field "${key}".` }));
}

export function specIssues(kind: Kind, spec: Record<string, unknown>): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const str = (path: string, value: unknown, min: number, max: number, label: string) => {
    if (value === undefined && min === 0) return;
    if (typeof value !== "string" || value.trim().length < min || value.length > max) issues.push({ code: "SPEC_INVALID", path, message: min ? `${label} is required (up to ${max.toLocaleString()} characters).` : `${label} can be up to ${max.toLocaleString()} characters.` });
  };
  const int = (path: string, value: unknown, min: number, max: number, label: string) => {
    if (value === undefined) return;
    if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) issues.push({ code: "SPEC_INVALID", path, message: `${label} must be a whole number from ${min} to ${max.toLocaleString()}.` });
  };
  const refList = (path: string, value: unknown, max: number, label: string) => {
    if (value === undefined) return;
    if (!Array.isArray(value)) { issues.push({ code: "SPEC_INVALID", path, message: `${label} must be a list.` }); return; }
    if (value.length > max) issues.push({ code: "SPEC_INVALID", path, message: `Up to ${max} ${label.toLowerCase()}.` });
    const names = new Set<string>();
    value.forEach((item, index) => {
      issues.push(...refIssues(`${path}.${index}`, item));
      const name = (item as { name?: string })?.name;
      if (name && names.has(name)) issues.push({ code: "SPEC_INVALID", path: `${path}.${index}`, message: `${name} is listed twice. Each name once.` });
      if (name) names.add(name);
    });
  };

  switch (kind) {
    case "Agent":
      issues.push(...unknownFields(spec, ["description", "instructions", "modelProfile", "tools", "policies", "maxTurns"]));
      str("description", spec.description, 0, 2000, "Description");
      str("instructions", spec.instructions, 1, 32000, "Instructions");
      issues.push(...refIssues("modelProfile", spec.modelProfile));
      refList("tools", spec.tools, 64, "Tools");
      refList("policies", spec.policies, 32, "Policies");
      int("maxTurns", spec.maxTurns, 1, 100, "Max turns");
      break;
    case "Tool":
      issues.push(...unknownFields(spec, ["description", "inputSchema", "outputSchema", "sideEffects", "timeoutMs", "connector"]));
      str("description", spec.description, 1, 2000, "Description");
      if ((spec.inputSchema as { type?: string })?.type !== "object") issues.push({ code: "SPEC_INVALID", path: "inputSchema", message: "Must be an object schema (type: object)." });
      if (!["none", "read", "write"].includes(spec.sideEffects as string)) issues.push({ code: "SPEC_INVALID", path: "sideEffects", message: "Choose none, read or write." });
      int("timeoutMs", spec.timeoutMs, 100, 900000, "Timeout");
      if (spec.connector !== undefined) issues.push(...refIssues("connector", spec.connector));
      break;
    case "ModelProfile":
      str("provider", spec.provider, 1, 63, "Provider");
      str("model", spec.model, 1, 128, "Model");
      break;
    case "Policy":
      if (!["content-safety", "data-access", "tool-use", "rate"].includes(spec.policyType as string)) issues.push({ code: "SPEC_INVALID", path: "policyType", message: "Choose a policy type." });
      if (!Array.isArray(spec.rules) || !spec.rules.length) issues.push({ code: "SPEC_INVALID", path: "rules", message: "Add 1 to 200 rules." });
      break;
    case "Connector":
      str("provider", spec.provider, 1, 63, "Provider");
      if (!Array.isArray(spec.capabilities) || !spec.capabilities.length) issues.push({ code: "SPEC_INVALID", path: "capabilities", message: "Add at least one capability." });
      break;
    case "PoolPolicy":
      issues.push(...refIssues("agent", spec.agent));
      int("maxConcurrent", spec.maxConcurrent ?? -1, 1, 10000, "Max concurrent");
      break;
  }
  return issues;
}

function dependencyIssues(db: MockDb, kind: Kind, spec: Record<string, unknown>): ValidationIssue[] {
  return referencesOf(kind, spec).flatMap((dep, index): ValidationIssue[] => {
    const found = findVersion(db, dep.kind, dep.name, dep.version);
    if (!found) return [{ code: "DEPENDENCY_NOT_FOUND", path: `dependencies.${index}`, message: `${dep.kind} ${dep.name}@${dep.version} does not exist in this namespace.` }];
    if (found.state !== "PUBLISHED") return [{ code: "DEPENDENCY_NOT_PUBLISHED", path: `dependencies.${index}`, message: `${dep.kind} ${dep.name}@${dep.version} is ${found.state}, not PUBLISHED. Publish it first.` }];
    return [];
  });
}

/* ── The mock API ───────────────────────────────────────────────────────── */

export function createMockApi(scope: { clientId: string; productLine: string; namespace: string }, ctx: () => CallerContext): RegistryApi {
  async function run<T>(need: Need, fn: (db: MockDb) => T, options: { mutate?: boolean; runtime?: boolean } = {}): Promise<T> {
    const settings = getSettings();
    await sleep(settings.latency * (0.6 + Math.random() * 0.6));
    if (options.runtime && settings.outage) fail("SERVICE_UNAVAILABLE");
    if (settings.enforceRoles && !allowed(need)) fail("FORBIDDEN", { requiredRole: roleFor(need) });
    const db = getDb();
    const result = fn(db);
    if (options.mutate) commit();
    return structuredClone(result);
  }

  function allowed(need: Need) {
    const roles = ctx().roles;
    const admin = roles.includes("Registry.Admin");
    switch (need) {
      case "read": return roles.includes("Registry.Read") || admin;
      case "author": return roles.includes("Registry.Author") || admin;
      case "approve": return roles.includes("Registry.Approve") || admin;
      case "publish": return roles.includes("Registry.Publish") || admin;
      case "admin": return admin;
      case "revokeRelease": return admin || roles.includes("Registry.SecurityOfficer");
      case "resolve": return roles.includes("Registry.Resolve") || admin;
      case "audit": return roles.includes("Registry.Audit") || admin;
    }
  }
  const roleFor = (need: Need) => ({ read: "Registry.Read", author: "Registry.Author", approve: "Registry.Approve", publish: "Registry.Publish", admin: "Registry.Admin", revokeRelease: "Registry.Admin or Registry.SecurityOfficer", resolve: "Registry.Resolve", audit: "Registry.Audit" })[need];

  const actor = () => ctx().actor;

  function log(db: MockDb, action: AuditAction, resource: string, outcome: "success" | "rejected" = "success") {
    const caller = ctx();
    const event: AuditEvent = { action, resource, outcome, actor: caller.actor, principal: caller.callerType === "service" ? caller.actor : "inflow-management-portal", callerType: caller.callerType ?? "user", correlationId: correlationId(), at: now() };
    db.audit.push(event);
  }

  function emit(db: MockDb, type: EventType, subject: string, data: Record<string, unknown>) {
    const event: ChangeEvent = { specversion: "1.0", id: uuidFrom(), source: `/registry/clients/${scope.clientId}`, type, subject, time: now(), datacontenttype: "application/json", data: { ...data, productLine: scope.productLine, namespace: scope.namespace }, correlationid: correlationId() };
    db.changes.push(event);
  }

  /** Writes a rejected audit line and keeps it even though the call fails. */
  function reject(db: MockDb, action: AuditAction, resource: string, name: ErrorName, details?: Record<string, unknown>): never {
    log(db, action, resource, "rejected");
    commit();
    return fail(name, details);
  }

  function idempotent<T>(db: MockDb, operation: string, key: string | undefined, body: unknown, create: () => T): T {
    if (!key) return create();
    if (!/^[\w.:-]{1,200}$/.test(key)) fieldError("Idempotency-Key", "1 to 200 letters, digits, _ . : -");
    const slot = `${actor()}|${operation}|${key}`;
    const fingerprint = canonical(body);
    const stored = db.idempotency[slot];
    if (stored) {
      if (stored.fingerprint !== fingerprint) fail("IDEMPOTENCY_KEY_CONFLICT");
      return stored.result as T;
    }
    const result = create();
    db.idempotency[slot] = { fingerprint, result };
    return result;
  }

  function entryOf(db: MockDb, entryId: string): Entry & { deleted?: boolean } {
    const entry = db.entries.find((item) => item.entryId === entryId && !item.deleted);
    return entry ?? fail("ENTRY_NOT_FOUND", { entryId });
  }

  function versionOf(db: MockDb, entryId: string, version: string): Version {
    entryOf(db, entryId);
    const found = db.versions.find((item) => item.entryId === entryId && item.version === version);
    return found ?? fail("VERSION_NOT_FOUND", { entryId, version });
  }

  function checkSpecSize(spec: unknown) {
    if (canonical(spec).length > SPEC_BYTES) fail("SPEC_TOO_LARGE", { limitBytes: SPEC_BYTES });
  }

  function checkLabels(labels: unknown) {
    if (labels === undefined) return;
    if (!Array.isArray(labels) || labels.length > 50) fieldError("labels", "Up to 50 labels.");
    const bad = labels.find((label) => typeof label !== "string" || !LABEL.test(label));
    if (bad !== undefined) fieldError("labels", `"${String(bad)}" is not a valid label. Use key or key=value, lower case.`);
    if (new Set(labels).size !== labels.length) fieldError("labels", "Each label once.");
  }

  /** Moves a version to the next state after checking its current state and revision. */
  function transition(db: MockDb, entryId: string, version: string, required: VersionState[], expectedRevision?: number) {
    const found = versionOf(db, entryId, version);
    if (!required.includes(found.state)) fail("INVALID_STATE_TRANSITION", { state: found.state, requiredStates: required });
    if (expectedRevision !== undefined && expectedRevision !== found.revision) fail("VERSION_REVISION_MISMATCH", { currentRevision: found.revision });
    return found;
  }

  function touch(version: Version) {
    version.revision++;
    version.updatedAt = now();
  }

  const versionEvent = (version: Version) => ({ entryId: version.entryId, versionId: version.versionId, kind: version.kind, name: version.name, version: version.version, digest: version.digest });
  const resourceOf = (version: Version) => `${version.kind}/${version.name}@${version.version}`;

  return {
    getCapabilities: () => run("read", (): RegistryCapabilities => ({
      apiVersion: "v1",
      kinds: [
        { kind: "Connector", description: "A connector type and what it can do.", dependsOn: [], specSchema: { type: "object", required: ["provider", "capabilities"] } },
        { kind: "ModelProfile", description: "A model and its generation settings.", dependsOn: [], specSchema: { type: "object", required: ["provider", "model"] } },
        { kind: "Policy", description: "A set of allow or deny rules.", dependsOn: [], specSchema: { type: "object", required: ["policyType", "rules"] } },
        { kind: "Tool", description: "A callable tool with its input and output contract.", dependsOn: ["Connector"], specSchema: { type: "object", required: ["description", "inputSchema", "sideEffects"] } },
        { kind: "Agent", description: "Instructions plus a model profile, tools and policies.", dependsOn: ["ModelProfile", "Tool", "Policy"], specSchema: { type: "object", required: ["instructions", "modelProfile"] } },
        { kind: "PoolPolicy", description: "Warm-pool limits for one agent version.", dependsOn: ["Agent"], specSchema: { type: "object", required: ["agent", "maxConcurrent"] } },
      ],
      lifecycle: { states: ["DRAFT", "VALIDATED", "APPROVED", "PUBLISHED", "DEPRECATED", "REVOKED", "RETIRED"], editable: EDITABLE, revocable: ["PUBLISHED", "DEPRECATED"], retirable: ["DEPRECATED"] },
      environments: ["dev", "test", "stg", "prod"],
      limits: { specBytes: SPEC_BYTES, releaseItemsMax: RELEASE_MAX, resolveBatchMax: 100, pageMax: 100, feedPageMax: 200, labelsMax: 50, dependencyDepth: 8 },
      events: { specVersion: "1.0", types: ["registry.version.published.v1", "registry.version.deprecated.v1", "registry.version.revoked.v1", "registry.version.retired.v1", "registry.release.created.v1", "registry.release.revoked.v1", "registry.entry.updated.v1", "registry.entry.deleted.v1", "registry.alias.promoted.v1"] },
      admissionReasons: ["ADMITTED", "UNKNOWN_DIGEST", "REVOKED", "DEPENDENCY_REVOKED", "RETIRED"],
      roles: ["Registry.Read", "Registry.Author", "Registry.Approve", "Registry.Publish", "Registry.Admin", "Registry.Resolve", "Registry.Audit", "Registry.TenantContext", "Registry.SecurityOfficer"],
    })),

    /* Entries */
    listEntries: (query = {}) => run("read", (db) => page(
      db.entries.filter((entry) => !entry.deleted && (!query.kind || entry.kind === query.kind)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      query,
    )),
    getEntry: (entryId) => run("read", (db) => entryOf(db, entryId)),
    updateEntry: (entryId, body) => run("author", (db) => {
      const entry = entryOf(db, entryId);
      if (typeof body.expectedRevision !== "number") fieldError("expectedRevision", "Send the revision you read.");
      if (body.expectedRevision !== entry.revision) fail("ENTRY_REVISION_MISMATCH", { currentRevision: entry.revision });
      checkLabels(body.labels);
      if (body.displayName !== undefined) entry.displayName = body.displayName || undefined;
      if (body.description !== undefined) entry.description = body.description || undefined;
      if (body.owner !== undefined) entry.owner = body.owner || undefined;
      if (body.labels !== undefined) entry.labels = body.labels;
      entry.revision++;
      entry.updatedBy = actor();
      entry.updatedAt = now();
      log(db, "entry.update", `${entry.kind}/${entry.name}`);
      emit(db, "registry.entry.updated.v1", `${entry.kind}/${entry.name}`, { entryId, kind: entry.kind, name: entry.name, revision: entry.revision });
      return entry;
    }, { mutate: true }),
    deleteEntry: (entryId) => run("author", (db) => {
      const entry = entryOf(db, entryId);
      const versions = db.versions.filter((item) => item.entryId === entryId);
      const liveVersions = versions.filter((item) => item.state === "PUBLISHED" || item.state === "DEPRECATED").map((item) => item.version);
      const releaseIds = db.releases.filter((release) => !release.revokedAt && release.items.some((item) => item.entryId === entryId)).map((release) => release.releaseId);
      const dependents = versions.flatMap((item) => dependentsOf(db, item)).map(resourceOf);
      if (liveVersions.length || releaseIds.length || dependents.length) {
        fail("ENTRY_IN_USE", { ...(liveVersions.length ? { liveVersions } : {}), ...(releaseIds.length ? { releaseIds } : {}), ...(dependents.length ? { dependents } : {}) });
      }
      entry.deleted = true;
      entry.revision++;
      log(db, "entry.delete", `${entry.kind}/${entry.name}`);
      emit(db, "registry.entry.deleted.v1", `${entry.kind}/${entry.name}`, { entryId, kind: entry.kind, name: entry.name, revision: entry.revision });
    }, { mutate: true }),

    /* POST /agents: the entry and its first DRAFT in one call */
    createAgent: (body, key) => run("author", (db) => idempotent(db, "createKind", key, body, () => {
      const allowedKeys = ["name", "displayName", "description", "owner", "labels", "version", "changeNote", "agentSpec"];
      const extra = Object.keys(body).find((field) => !allowedKeys.includes(field));
      if (extra) fieldError(extra, "Unknown field.");
      if (!NAME.test(body.name ?? "")) fieldError("name", "Lowercase, starts with a letter, up to 128 letters, digits, . _ -");
      if (!SEMVER.test(body.version ?? "")) fieldError("version", "Use an exact version such as 1.0.0.");
      if (!body.agentSpec || typeof body.agentSpec !== "object") fieldError("agentSpec", "The agent body is required.");
      if ((body.displayName?.length ?? 0) > 200) fieldError("displayName", "Up to 200 characters.");
      if ((body.description?.length ?? 0) > 2000) fieldError("description", "Up to 2,000 characters.");
      checkLabels(body.labels);
      checkSpecSize(body.agentSpec);
      if (findEntry(db, "Agent", body.name)) fail("ENTRY_ALREADY_EXISTS", { kind: "Agent", name: body.name });
      const time = now();
      const entry: Entry = {
        entryId: uuidFrom(), productLine: scope.productLine, namespace: scope.namespace, kind: "Agent", name: body.name,
        displayName: body.displayName || undefined, description: body.description || undefined, owner: body.owner || undefined, labels: body.labels ?? [],
        revision: 1, createdBy: actor(), createdAt: time, updatedAt: time,
      };
      const spec = body.agentSpec as unknown as Record<string, unknown>;
      const version: Version = {
        versionId: uuidFrom(), entryId: entry.entryId, kind: "Agent", name: body.name, version: body.version, state: "DRAFT", revision: 1,
        dependencies: referencesOf("Agent", spec), changeNote: body.changeNote || undefined, authoredBy: actor(), lastEditedBy: actor(),
        createdAt: time, updatedAt: time, spec,
      };
      db.entries.push(entry);
      db.versions.push(version);
      log(db, "entry.create", `Agent/${entry.name}`);
      log(db, "version.create", resourceOf(version));
      return { entry, version };
    }), { mutate: true }),

    /* Versions */
    listVersions: (entryId, query = {}) => run("read", (db) => {
      entryOf(db, entryId);
      return page(db.versions.filter((item) => item.entryId === entryId).sort((a, b) => compareSemver(b.version, a.version)).map(summary), { limit: 100, ...query });
    }),
    getVersion: (entryId, version) => run("read", (db) => versionOf(db, entryId, version)),
    createVersion: (entryId, body, key) => run("author", (db) => idempotent(db, `createVersion:${entryId}`, key, body, () => {
      const entry = entryOf(db, entryId);
      if (!SEMVER.test(body.version ?? "")) fieldError("version", "Use an exact version such as 1.1.0.");
      if (!body.spec || typeof body.spec !== "object") fieldError("spec", "The body is required.");
      checkSpecSize(body.spec);
      if (db.versions.some((item) => item.entryId === entryId && item.version === body.version)) fail("VERSION_ALREADY_EXISTS", { version: body.version });
      const time = now();
      const version: Version = {
        versionId: uuidFrom(), entryId, kind: entry.kind, name: entry.name, version: body.version, state: "DRAFT", revision: 1,
        dependencies: referencesOf(entry.kind, body.spec), changeNote: body.changeNote || undefined, authoredBy: actor(), lastEditedBy: actor(),
        createdAt: time, updatedAt: time, spec: body.spec,
      };
      db.versions.push(version);
      log(db, "version.create", resourceOf(version));
      return version;
    }), { mutate: true }),
    updateVersion: (entryId, version, body) => run("author", (db) => {
      if (typeof body.expectedRevision !== "number") fieldError("expectedRevision", "Send the revision you read.");
      const found = transition(db, entryId, version, EDITABLE, body.expectedRevision);
      if (body.spec !== undefined) {
        checkSpecSize(body.spec);
        found.spec = body.spec;
        found.dependencies = referencesOf(found.kind, body.spec);
      }
      if (body.changeNote !== undefined) found.changeNote = body.changeNote || undefined;
      // Any edit sends the version back to DRAFT and clears validation and approval.
      found.state = "DRAFT";
      found.validation = undefined;
      found.approvedBy = undefined;
      found.approvedAt = undefined;
      found.lastEditedBy = actor();
      touch(found);
      log(db, "version.update", resourceOf(found));
      return found;
    }, { mutate: true }),
    listDependents: (entryId, version) => run("read", (db) => page(dependentsOf(db, versionOf(db, entryId, version)).map(summary), { limit: 100 })),

    /* Lifecycle */
    validateVersion: (entryId, version, body = {}) => run("author", (db) => {
      const found = transition(db, entryId, version, ["DRAFT", "VALIDATED"], body.expectedRevision);
      const issues = [...specIssues(found.kind, found.spec), ...dependencyIssues(db, found.kind, found.spec)];
      found.validation = { ok: issues.length === 0, issues, at: now() };
      if (issues.length) {
        found.state = "DRAFT";
        touch(found);
        return reject(db, "version.validate", resourceOf(found), "VERSION_VALIDATION_FAILED", { issues });
      }
      found.state = "VALIDATED";
      found.dependencies = found.dependencies.map((dep) => ({ ...dep, digest: findVersion(db, dep.kind, dep.name, dep.version)?.digest }));
      touch(found);
      log(db, "version.validate", resourceOf(found));
      return found;
    }, { mutate: true }),
    approveVersion: (entryId, version, body = {}) => run("approve", (db) => {
      const found = transition(db, entryId, version, ["VALIDATED"], body.expectedRevision);
      if (found.authoredBy === actor() || found.lastEditedBy === actor()) {
        return reject(db, "version.approve", resourceOf(found), "SEPARATE_APPROVER_REQUIRED", { authoredBy: found.authoredBy, lastEditedBy: found.lastEditedBy });
      }
      found.state = "APPROVED";
      found.approvedBy = actor();
      found.approvedAt = now();
      touch(found);
      log(db, "version.approve", resourceOf(found));
      return found;
    }, { mutate: true }),
    publishVersion: (entryId, version, body = {}) => run("publish", (db) => {
      const found = transition(db, entryId, version, ["APPROVED"], body.expectedRevision);
      // Publish re-checks the body and the dependencies inside the same transaction.
      const issues = [...specIssues(found.kind, found.spec), ...dependencyIssues(db, found.kind, found.spec)];
      if (issues.length) return reject(db, "version.publish", resourceOf(found), "VERSION_VALIDATION_FAILED", { issues });
      found.dependencies = referencesOf(found.kind, found.spec).map((dep) => ({ ...dep, digest: findVersion(db, dep.kind, dep.name, dep.version)?.digest }));
      found.digest = computeDigest(found);
      found.state = "PUBLISHED";
      found.publishedBy = actor();
      found.publishedAt = now();
      touch(found);
      const entry = entryOf(db, entryId);
      entry.lastPublishedVersion = found.version;
      entry.updatedAt = found.publishedAt;
      log(db, "version.publish", resourceOf(found));
      emit(db, "registry.version.published.v1", resourceOf(found), versionEvent(found));
      return found;
    }, { mutate: true }),
    deprecateVersion: (entryId, version, body = {}) => run("publish", (db) => {
      const found = transition(db, entryId, version, ["PUBLISHED"], body.expectedRevision);
      found.state = "DEPRECATED";
      found.deprecatedAt = now();
      touch(found);
      log(db, "version.deprecate", resourceOf(found));
      emit(db, "registry.version.deprecated.v1", resourceOf(found), versionEvent(found));
      return found;
    }, { mutate: true }),
    retireVersion: (entryId, version, body = {}) => run("publish", (db) => {
      const found = transition(db, entryId, version, ["DEPRECATED"], body.expectedRevision);
      const holds = holdsOf(db, found.versionId);
      if (holds.length) return reject(db, "version.retire", resourceOf(found), "VERSION_ON_HOLD", { holds });
      found.state = "RETIRED";
      found.retiredAt = now();
      touch(found);
      log(db, "version.retire", resourceOf(found));
      emit(db, "registry.version.retired.v1", resourceOf(found), versionEvent(found));
      return found;
    }, { mutate: true }),
    revokeVersion: (entryId, version, body) => run("admin", (db) => {
      if (!body?.reason || body.reason.trim().length < 3) fieldError("reason", "Give a reason of at least 3 characters.");
      const found = transition(db, entryId, version, ["PUBLISHED", "DEPRECATED"], body.expectedRevision);
      // Gate, epoch and deny overlay change together, so the next resolve or admission refuses.
      found.state = "REVOKED";
      found.revokedAt = now();
      found.revokedReason = body.reason.trim();
      touch(found);
      if (found.digest && !db.deny.includes(found.digest)) db.deny.push(found.digest);
      db.epoch++;
      log(db, "version.revoke", resourceOf(found));
      emit(db, "registry.version.revoked.v1", resourceOf(found), versionEvent(found));
      return found;
    }, { mutate: true }),

    /* Releases */
    listReleases: (query = {}) => run("read", (db) => page(
      db.releases.filter((release) => !query.environment || release.environment === query.environment).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      query,
    )),
    getRelease: (releaseId) => run("read", (db) => db.releases.find((item) => item.releaseId === releaseId) ?? fail("RELEASE_NOT_FOUND", { releaseId })),
    createRelease: (body, key) => run("publish", (db) => idempotent(db, "createRelease", key, body, () => {
      if (!ENVS.includes(body.environment)) fieldError("environment", "Choose dev, test, stg or prod.");
      if (!Array.isArray(body.items) || !body.items.length) fieldError("items", "Add at least one published version.");
      const rootKeys = body.items.map((item) => `${item.kind}/${item.name}`);
      if (new Set(rootKeys).size !== rootKeys.length) fail("RELEASE_DUPLICATE_ITEM", { items: rootKeys });
      const blocked: { ref: Ref; reason: string; index?: number; requiredBy?: string }[] = [];
      body.items.forEach((ref, index) => {
        const found = findVersion(db, ref.kind, ref.name, ref.version);
        if (!found) blocked.push({ ref, reason: "NOT_FOUND", index });
        else if (found.state !== "PUBLISHED") blocked.push({ ref, reason: found.state, index });
      });
      if (blocked.length) fail("RELEASE_ITEM_NOT_RELEASABLE", { items: blocked });
      // The server adds every dependency at the exact version its item pinned.
      const { versions, addedBy } = closureOf(db, body.items);
      versions.forEach((version) => {
        if (version.state !== "PUBLISHED") blocked.push({ ref: { kind: version.kind, name: version.name, version: version.version }, reason: version.state, requiredBy: addedBy.get(version.versionId) });
      });
      if (blocked.length) fail("RELEASE_ITEM_NOT_RELEASABLE", { items: blocked });
      const byEntry = new Map<string, string[]>();
      versions.forEach((version) => byEntry.set(`${version.kind}/${version.name}`, [...(byEntry.get(`${version.kind}/${version.name}`) ?? []), version.version]));
      const duplicates = [...byEntry.entries()].filter(([, list]) => list.length > 1).map(([entry, list]) => `${entry}: ${list.join(", ")}`);
      if (duplicates.length) fail("RELEASE_DUPLICATE_ITEM", { items: duplicates });
      if (versions.length > RELEASE_MAX) fieldError("items", `A release holds up to ${RELEASE_MAX} items with its dependencies.`);
      const release: Release = {
        releaseId: uuidFrom(), environment: body.environment, items: versions.map(releaseItemOf), manifestDigest: "",
        runtimeProfile: body.runtimeProfile || undefined, bindings: body.bindings && Object.keys(body.bindings).length ? body.bindings : undefined,
        notes: body.notes || undefined, createdBy: actor(), createdAt: now(),
      };
      release.manifestDigest = manifestDigestOf(release);
      db.releases.push(release);
      log(db, "release.create", `Release/${release.releaseId}`);
      emit(db, "registry.release.created.v1", `Release/${release.releaseId}`, { releaseId: release.releaseId, environment: release.environment, manifestDigest: release.manifestDigest, itemCount: release.items.length });
      return release;
    }), { mutate: true }),
    revokeRelease: (releaseId, body) => run("revokeRelease", (db) => {
      if (!body?.reason || body.reason.trim().length < 3) fieldError("reason", "Give a reason of at least 3 characters.");
      const release = db.releases.find((item) => item.releaseId === releaseId) ?? fail("RELEASE_NOT_FOUND", { releaseId });
      if (release.revokedAt) fail("CONFLICT", { reason: "The release is already revoked.", revokedAt: release.revokedAt });
      release.revokedAt = now();
      release.revokedReason = body.reason.trim();
      db.epoch++;
      log(db, "release.revoke", `Release/${releaseId}`);
      emit(db, "registry.release.revoked.v1", `Release/${releaseId}`, { releaseId, environment: release.environment, manifestDigest: release.manifestDigest, reason: release.revokedReason });
      return release;
    }, { mutate: true }),

    /* Aliases */
    getAlias: (environment, alias) => run("read", (db) => db.aliases.find((item) => item.environment === environment && item.alias === alias) ?? fail("ALIAS_NOT_FOUND", { environment, alias })),
    moveAlias: (environment, alias, body) => run("publish", (db) => {
      if (!/^[a-z][a-z0-9-]{0,62}$/.test(alias)) fieldError("alias", "Lowercase letters, digits and -");
      const release = db.releases.find((item) => item.releaseId === body.releaseId) ?? fail("RELEASE_NOT_FOUND", { releaseId: body.releaseId });
      if (release.revokedAt) fail("RELEASE_REVOKED", { releaseId: release.releaseId });
      if (release.environment !== environment) fail("ENVIRONMENT_MISMATCH", { releaseEnvironment: release.environment, aliasEnvironment: environment });
      const existing = db.aliases.find((item) => item.environment === environment && item.alias === alias);
      if (existing) {
        if (body.expectedRevision !== undefined && body.expectedRevision !== existing.revision) fail("ALIAS_REVISION_MISMATCH", { currentRevision: existing.revision });
      } else if (body.expectedRevision !== undefined && body.expectedRevision > 0) {
        fail("ALIAS_NOT_FOUND", { environment, alias });
      }
      const previousReleaseId = existing?.releaseId ?? null;
      const next: Alias = { environment, alias, releaseId: release.releaseId, revision: (existing?.revision ?? 0) + 1, updatedBy: actor(), updatedAt: now() };
      if (existing) Object.assign(existing, next); else db.aliases.push(next);
      log(db, "alias.move", `Alias/${environment}/${alias}`);
      emit(db, "registry.alias.promoted.v1", `Alias/${environment}/${alias}`, { environment, alias, releaseId: release.releaseId, previousReleaseId, revision: next.revision });
      return next;
    }, { mutate: true }),

    /* Runtime */
    resolve: (body) => run("resolve", (db) => {
      if (!ENVS.includes(body.environment)) fieldError("environment", "Choose dev, test, stg or prod.");
      const epoch = db.epoch;
      const alias = db.aliases.find((item) => item.environment === body.environment && item.alias === body.alias) ?? fail("ALIAS_NOT_FOUND", { environment: body.environment, alias: body.alias });
      const release = db.releases.find((item) => item.releaseId === alias.releaseId) ?? fail("RELEASE_NOT_FOUND", { releaseId: alias.releaseId });
      if (release.revokedAt) fail("RELEASE_REVOKED", { releaseId: release.releaseId });
      const revokedDigests = release.items.map((item) => item.digest).filter((digest) => db.deny.includes(digest));
      if (revokedDigests.length) fail("RELEASE_REVOKED_CONTENT", { revokedDigests });
      return {
        environment: body.environment, alias: body.alias, aliasRevision: alias.revision, releaseId: release.releaseId, manifestDigest: release.manifestDigest,
        items: release.items.map((item) => ({ kind: item.kind, name: item.name, version: item.version, digest: item.digest, ...(body.includeSpecs ? { spec: db.versions.find((v) => v.versionId === item.versionId)?.spec } : {}) })),
        ...(release.runtimeProfile || release.bindings ? { runtimeBinding: { runtimeProfile: release.runtimeProfile, bindings: release.bindings } } : {}),
        securityEpoch: epoch, resolvedAt: now(),
      };
    }, { runtime: true }),
    admit: (body) => run("resolve", (db) => {
      if (!DIGEST.test(body.digest ?? "")) fieldError("digest", "sha256: plus 64 lowercase hex characters.");
      const purpose = body.purpose ?? "execute";
      if (purpose === "execute" && body.effect) fieldError("effect", "Send effect only when purpose is dispatch.");
      if (purpose === "dispatch" && !body.effect) fieldError("effect", "Required when purpose is dispatch.");
      if (purpose === "dispatch" && body.effect !== "read") {
        if (!body.executionId) fieldError("executionId", "Required for a write or unknown-effect dispatch.");
        if (!DIGEST.test(body.actionDigest ?? "")) fieldError("actionDigest", "Required for a write or unknown-effect dispatch.");
      }
      const e1 = db.epoch;
      const version = db.versions.find((item) => item.digest === body.digest);
      const answer = (admitted: boolean, reason: "ADMITTED" | "UNKNOWN_DIGEST" | "REVOKED" | "DEPENDENCY_REVOKED" | "RETIRED", deniedDigests: string[] = []) => ({
        admitted, reason, digest: body.digest, ...(version ? { version: { kind: version.kind, name: version.name, version: version.version } } : {}), deniedDigests, securityEpoch: e1,
      });
      if (!version) return answer(false, "UNKNOWN_DIGEST");
      if (db.deny.includes(body.digest)) return answer(false, "REVOKED", [body.digest]);
      const closure = closureOf(db, [{ kind: version.kind, name: version.name, version: version.version }]).versions;
      const denied = closure.map((item) => item.digest).filter((digest): digest is string => Boolean(digest && db.deny.includes(digest)));
      if (denied.length) return answer(false, "DEPENDENCY_REVOKED", denied);
      if (version.state === "RETIRED") return answer(false, "RETIRED");
      if (purpose === "dispatch" && body.effect !== "read") {
        const time = now();
        db.intents.push({ digest: body.digest, executionId: body.executionId!, actionDigest: body.actionDigest!, effect: body.effect!, at: time, expiresAt: new Date(Date.now() + 7 * 86400_000).toISOString() });
        commit();
      }
      return answer(true, "ADMITTED");
    }, { runtime: true }),

    /* Audit and changes */
    listAuditEvents: (query = {}) => run("audit", (db) => {
      let offset = 0;
      if (query.cursor) {
        const [tag, rawOffset, issued, filters] = atob(query.cursor).split("|");
        if (tag !== "audit" || Date.now() - Number(issued) > AUDIT_CURSOR_MS || filters !== canonical({ ...query, cursor: undefined })) fail("INVALID_CURSOR");
        offset = Number(rawOffset);
      }
      const limit = Math.min(Math.max(query.limit ?? 50, 1), 200);
      const matching = db.audit.filter((event) =>
        (!query.action || event.action === query.action) && (!query.outcome || event.outcome === query.outcome) &&
        (!query.actor || event.actor === query.actor) && (!query.resource || event.resource.toLowerCase().includes(query.resource.toLowerCase())) &&
        (!query.from || event.at >= query.from) && (!query.to || event.at <= query.to),
      ).sort((a, b) => b.at.localeCompare(a.at));
      const items = matching.slice(offset, offset + limit);
      const more = offset + limit < matching.length;
      return { items, ...(more ? { nextCursor: btoa(`audit|${offset + limit}|${Date.now()}|${canonical({ ...query, cursor: undefined })}`) } : {}) };
    }),
    listChanges: (query = {}) => run("read", (db) => {
      let offset = 0;
      if (query.cursor) {
        const [tag, rawOffset] = atob(query.cursor).split("|");
        if (tag !== "changes" || Number.isNaN(Number(rawOffset))) fail("INVALID_CURSOR");
        offset = Number(rawOffset);
      }
      const limit = Math.min(Math.max(query.limit ?? 50, 1), 200);
      // Only events older than 5 seconds, so a slow writer cannot be skipped.
      const settled = db.changes.filter((event) => Date.now() - new Date(event.time).getTime() > 5000);
      const items = settled.slice(offset, offset + limit);
      return { items, nextCursor: btoa(`changes|${offset + items.length}`) };
    }),
  };
}


