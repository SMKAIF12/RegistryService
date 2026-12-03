import type { AuditAction, AuditEvent, ChangeEvent, Entry, EventType, Kind, Ref, Release, Version, VersionState } from "../types";
import { correlationId, uuidFrom } from "./hash";
import { closureOf, computeDigest, manifestDigestOf, releaseItemOf } from "./logic";
import { referencesOf, type MockDb } from "./store";

const SCOPE = { productLine: "docsai", namespace: "default" };
const PRIYA = "priya@acme.example";
const ARJUN = "arjun@acme.example";
const KARTHIK = "karthik@acme.example";
const ADMIN = "kavya@acme.example";
const SEC = "ravi@acme.example";

const at = (day: string, time = "09:00") => `2026-${day}T${time}:00.000Z`;
const plusHours = (iso: string, hours: number) => new Date(new Date(iso).getTime() + hours * 3600_000).toISOString();

interface VersionDef {
  v: string;
  state: VersionState;
  spec: Record<string, unknown>;
  note?: string;
  created: string;
  author?: string;
  editor?: string;
  revokedReason?: string;
  /** For DEPRECATED, RETIRED and REVOKED: when that happened. */
  endedAt?: string;
}

interface EntryMeta { displayName: string; description: string; owner: string; labels: string[] }

export function buildSeed(): MockDb {
  const db: MockDb = { entries: [], versions: [], releases: [], aliases: [], deny: [], epoch: 3, audit: [], changes: [], idempotency: {}, intents: [] };
  const audit: AuditEvent[] = [];
  const changes: ChangeEvent[] = [];

  const log = (action: AuditAction, resource: string, actor: string, time: string, outcome: "success" | "rejected" = "success") =>
    audit.push({ action, resource, outcome, actor, principal: "inflow-management-portal", callerType: "user", correlationId: correlationId(), at: time });
  const emit = (type: EventType, subject: string, time: string, data: Record<string, unknown>) =>
    changes.push({ specversion: "1.0", id: uuidFrom(`${type}${subject}${time}`), source: "/registry/clients/client-acme", type, subject, time, datacontenttype: "application/json", data: { ...data, ...SCOPE } });

  function add(kind: Kind, name: string, meta: EntryMeta, defs: VersionDef[]) {
    const first = defs[0];
    const entry: Entry = {
      entryId: uuidFrom(`entry/${kind}/${name}`), ...SCOPE, kind, name, ...meta,
      revision: 1, createdBy: first.author ?? PRIYA, createdAt: first.created, updatedAt: first.created,
    };
    db.entries.push(entry);
    log("entry.create", `${kind}/${name}`, entry.createdBy, first.created);

    for (const def of defs) {
      const author = def.author ?? PRIYA;
      const editor = def.editor ?? author;
      const resource = `${kind}/${name}@${def.v}`;
      const dependencies = referencesOf(kind, def.spec);
      const reached = (state: VersionState) => order.indexOf(def.state) >= order.indexOf(state) || ["DEPRECATED", "RETIRED", "REVOKED"].includes(def.state);
      const order: VersionState[] = ["DRAFT", "VALIDATED", "APPROVED", "PUBLISHED"];
      const validatedAt = plusHours(def.created, 2);
      const approvedAt = plusHours(def.created, 6);
      const publishedAt = plusHours(def.created, 8);

      const version: Version = {
        versionId: uuidFrom(`version/${resource}`), entryId: entry.entryId, kind, name, version: def.v, state: def.state,
        revision: 1, dependencies, changeNote: def.note, authoredBy: author, lastEditedBy: editor,
        createdAt: def.created, updatedAt: def.created, spec: def.spec,
      };
      log("version.create", resource, author, def.created);

      if (reached("VALIDATED")) {
        version.validation = { ok: true, issues: [], at: validatedAt };
        version.revision++;
        log("version.validate", resource, author, validatedAt);
      }
      if (reached("APPROVED")) {
        version.approvedBy = ARJUN; version.approvedAt = approvedAt; version.revision++;
        log("version.approve", resource, ARJUN, approvedAt);
      }
      if (reached("PUBLISHED")) {
        // Dependencies carry the digest they had when this version was published.
        version.dependencies = dependencies.map((dep) => ({ ...dep, digest: db.versions.find((item) => item.kind === dep.kind && item.name === dep.name && item.version === dep.version)?.digest }));
        version.digest = computeDigest(version);
        version.publishedBy = KARTHIK; version.publishedAt = publishedAt; version.revision++;
        entry.lastPublishedVersion = def.v;
        entry.updatedAt = publishedAt;
        log("version.publish", resource, KARTHIK, publishedAt);
        emit("registry.version.published.v1", resource, publishedAt, { entryId: entry.entryId, versionId: version.versionId, kind, name, version: def.v, digest: version.digest });
      }
      if (def.state === "DEPRECATED" || def.state === "RETIRED") {
        version.deprecatedAt = def.endedAt; version.revision++;
        log("version.deprecate", resource, KARTHIK, def.endedAt!);
        emit("registry.version.deprecated.v1", resource, def.endedAt!, { entryId: entry.entryId, versionId: version.versionId, kind, name, version: def.v, digest: version.digest });
      }
      if (def.state === "REVOKED") {
        version.revokedAt = def.endedAt; version.revokedReason = def.revokedReason; version.revision++;
        db.deny.push(version.digest!);
        db.epoch++;
        log("version.revoke", resource, ADMIN, def.endedAt!);
        emit("registry.version.revoked.v1", resource, def.endedAt!, { entryId: entry.entryId, versionId: version.versionId, kind, name, version: def.v, digest: version.digest });
      }
      version.updatedAt = def.endedAt ?? (reached("PUBLISHED") ? publishedAt : reached("APPROVED") ? approvedAt : reached("VALIDATED") ? validatedAt : def.created);
      db.versions.push(version);
    }
  }

  /* ── Connectors ─────────────────────────────────────────────────────── */
  add("Connector", "sharepoint-connector", { displayName: "SharePoint Online", description: "Document libraries in SharePoint Online.", owner: "integrations", labels: ["team=integrations"] }, [
    { v: "1.0.0", state: "PUBLISHED", created: at("10-02"), spec: { provider: "sharepoint", description: "SharePoint Online document libraries", capabilities: ["read", "watch"] }, note: "First version." },
    { v: "1.1.0", state: "DRAFT", created: at("11-29"), spec: { provider: "sharepoint", description: "SharePoint Online document libraries", capabilities: ["read", "watch", "write"] }, note: "Adds write for upload tools." },
  ]);
  add("Connector", "outlook-connector", { displayName: "Outlook Mail", description: "Exchange Online mailboxes.", owner: "integrations", labels: ["team=integrations"] }, [
    { v: "1.0.0", state: "PUBLISHED", created: at("10-03"), spec: { provider: "outlook", description: "Exchange Online mailboxes", capabilities: ["read", "send"] } },
  ]);

  /* ── Model profiles ─────────────────────────────────────────────────── */
  add("ModelProfile", "gpt-4-1-standard", { displayName: "GPT-4.1 Standard", description: "Balanced profile for most agents.", owner: "ai-platform", labels: ["tier=standard"] }, [
    { v: "1.0.0", state: "PUBLISHED", created: at("10-04"), spec: { provider: "azure-openai", model: "gpt-4.1", parameters: { temperature: 0.2, topP: 0.9, maxOutputTokens: 4096 } } },
    { v: "1.1.0", state: "PUBLISHED", created: at("11-05"), spec: { provider: "azure-openai", model: "gpt-4.1", parameters: { temperature: 0.1, topP: 0.9, maxOutputTokens: 8192 } }, note: "Lower temperature, longer answers." },
  ]);
  add("ModelProfile", "gpt-4o-mini-fast", { displayName: "GPT-4o mini Fast", description: "Low-latency profile for triage.", owner: "ai-platform", labels: ["tier=fast"] }, [
    { v: "1.0.0", state: "PUBLISHED", created: at("10-04", "11:00"), spec: { provider: "azure-openai", model: "gpt-4o-mini", parameters: { temperature: 0.3, maxOutputTokens: 2048 } } },
  ]);
  add("ModelProfile", "o3-reasoning", { displayName: "o3 Reasoning", description: "Reasoning model for complex reviews. Not published yet.", owner: "ai-platform", labels: ["tier=premium", "preview"] }, [
    { v: "0.9.0", state: "APPROVED", created: at("11-27"), spec: { provider: "azure-openai", model: "o3", parameters: { maxOutputTokens: 16000 } }, note: "Preview profile." },
  ]);

  /* ── Policies ───────────────────────────────────────────────────────── */
  add("Policy", "no-writes", { displayName: "No writes", description: "Blocks tools with write side effects.", owner: "security", labels: ["team=security"] }, [
    { v: "1.0.0", state: "PUBLISHED", created: at("10-05"), spec: { policyType: "tool-use", rules: [{ id: "no-writes", effect: "deny", condition: "tool.sideEffects == 'write'" }] } },
  ]);
  add("Policy", "pii-redaction", { displayName: "PII redaction", description: "Redacts personal data in answers.", owner: "security", labels: ["team=security", "pii"] }, [
    { v: "1.0.0", state: "PUBLISHED", created: at("10-06"), spec: { policyType: "data-access", rules: [{ id: "redact-email", effect: "deny", condition: "output contains email" }, { id: "redact-phone", effect: "deny", condition: "output contains phone" }] } },
    { v: "2.0.0", state: "VALIDATED", created: at("11-30"), author: ADMIN, spec: { policyType: "data-access", rules: [{ id: "redact-email", effect: "deny", condition: "output contains email" }, { id: "redact-phone", effect: "deny", condition: "output contains phone" }, { id: "redact-iban", effect: "deny", condition: "output contains iban" }] }, note: "Adds IBAN redaction." },
  ]);
  add("Policy", "rate-standard", { displayName: "Standard rate limit", description: "60 runs per minute per user.", owner: "ai-platform", labels: [] }, [
    { v: "1.0.0", state: "PUBLISHED", created: at("10-06", "12:00"), spec: { policyType: "rate", rules: [{ id: "per-user", effect: "deny", condition: "runs.perMinute(user) > 60" }] } },
  ]);
  add("Policy", "legacy-safety", { displayName: "Legacy content safety", description: "Older content filter. Replaced by the gateway filter.", owner: "security", labels: ["legacy"] }, [
    { v: "1.0.0", state: "DEPRECATED", created: at("09-12"), endedAt: at("11-18"), spec: { policyType: "content-safety", rules: [{ id: "block-hate", effect: "deny", condition: "category == 'hate'" }] } },
  ]);

  /* ── Tools ──────────────────────────────────────────────────────────── */
  const object = (props: Record<string, string>, required: string[] = []) => ({ type: "object", properties: Object.fromEntries(Object.entries(props).map(([key, type]) => [key, { type }])), required });
  add("Tool", "extract-invoice", { displayName: "Invoice extractor", description: "Reads supplier, total and due date from an invoice.", owner: "finance-platform", labels: ["team=finance", "pii"] }, [
    { v: "1.0.0", state: "PUBLISHED", created: at("10-08"), spec: { description: "Extracts supplier, total and due date from an invoice document.", inputSchema: object({ documentUrl: "string" }, ["documentUrl"]), outputSchema: object({ supplier: "string", total: "number", dueDate: "string" }), sideEffects: "read", timeoutMs: 30000, connector: { name: "sharepoint-connector", version: "1.0.0" } } },
  ]);
  add("Tool", "search-sharepoint", { displayName: "SharePoint search", description: "Full-text search over document libraries.", owner: "integrations", labels: [] }, [
    { v: "1.0.0", state: "PUBLISHED", created: at("10-09"), spec: { description: "Searches SharePoint libraries and returns matching documents.", inputSchema: object({ query: "string", top: "number" }, ["query"]), sideEffects: "read", timeoutMs: 15000, connector: { name: "sharepoint-connector", version: "1.0.0" } } },
  ]);
  add("Tool", "send-email", { displayName: "Send email", description: "Sends an email from the shared mailbox.", owner: "integrations", labels: ["writes"] }, [
    { v: "1.0.0", state: "PUBLISHED", created: at("10-10"), spec: { description: "Sends an email from the team mailbox.", inputSchema: object({ to: "string", subject: "string", body: "string" }, ["to", "subject", "body"]), sideEffects: "write", timeoutMs: 20000, connector: { name: "outlook-connector", version: "1.0.0" } } },
  ]);
  add("Tool", "lookup-vendor", { displayName: "Vendor lookup", description: "Finds a vendor in the master data.", owner: "finance-platform", labels: ["team=finance"] }, [
    { v: "1.0.0", state: "PUBLISHED", created: at("10-11"), spec: { description: "Looks up a vendor by name or tax id.", inputSchema: object({ query: "string" }, ["query"]), outputSchema: object({ vendorId: "string", name: "string" }), sideEffects: "none", timeoutMs: 5000 } },
  ]);
  add("Tool", "legacy-ocr", { displayName: "Legacy OCR", description: "Old OCR service. Revoked after a data leak.", owner: "finance-platform", labels: ["legacy"] }, [
    { v: "1.0.0", state: "REVOKED", created: at("09-15"), endedAt: at("11-26", "16:40"), revokedReason: "Data leak found in the OCR provider. Do not run.", spec: { description: "Runs OCR on a scanned page.", inputSchema: object({ imageUrl: "string" }, ["imageUrl"]), sideEffects: "read", timeoutMs: 60000 } },
  ]);

  /* ── Agents ─────────────────────────────────────────────────────────── */
  const mp = (name: string, version: string) => ({ name, version });
  add("Agent", "invoice-assistant", { displayName: "Invoice assistant", description: "Answers finance staff questions about supplier invoices.", owner: "finance-platform", labels: ["team=finance", "pii"] }, [
    { v: "1.0.0", state: "PUBLISHED", created: at("10-14"), note: "First version.", spec: { description: "Reads an invoice and answers questions about it.", instructions: "You help finance staff check supplier invoices. Use extract-invoice to read the document. Never change data.", modelProfile: mp("gpt-4-1-standard", "1.0.0"), tools: [mp("extract-invoice", "1.0.0")], policies: [mp("no-writes", "1.0.0")], maxTurns: 8 } },
    { v: "1.1.0", state: "PUBLISHED", created: at("11-12"), note: "Vendor lookup and PII redaction.", spec: { description: "Reads an invoice, checks the vendor and answers questions.", instructions: "You help finance staff check supplier invoices.\nUse extract-invoice to read the document and lookup-vendor to confirm the supplier.\nNever change data. Redact personal data in answers.", modelProfile: mp("gpt-4-1-standard", "1.1.0"), tools: [mp("extract-invoice", "1.0.0"), mp("lookup-vendor", "1.0.0")], policies: [mp("no-writes", "1.0.0"), mp("pii-redaction", "1.0.0")], maxTurns: 10 } },
    { v: "1.2.0", state: "DRAFT", created: at("12-02", "10:30"), note: "Searches SharePoint for related invoices.", spec: { description: "Adds SharePoint search for related invoices.", instructions: "You help finance staff check supplier invoices.\nUse extract-invoice to read the document, lookup-vendor to confirm the supplier and search-sharepoint to find related invoices.\nNever change data. Redact personal data in answers.", modelProfile: mp("gpt-4-1-standard", "1.1.0"), tools: [mp("extract-invoice", "1.0.0"), mp("lookup-vendor", "1.0.0"), mp("search-sharepoint", "1.0.0")], policies: [mp("no-writes", "1.0.0"), mp("pii-redaction", "1.0.0")], maxTurns: 12 } },
  ]);
  add("Agent", "email-triage", { displayName: "Email triage", description: "Sorts the shared inbox and drafts replies.", owner: "customer-ops", labels: ["team=ops"] }, [
    { v: "1.0.0", state: "DEPRECATED", created: at("10-16"), endedAt: at("11-25"), note: "First version.", spec: { instructions: "Sort incoming mail into billing, support and spam. Suggest a reply.", modelProfile: mp("gpt-4o-mini-fast", "1.0.0"), tools: [mp("search-sharepoint", "1.0.0")], policies: [mp("legacy-safety", "1.0.0")], maxTurns: 6 } },
    { v: "2.0.0", state: "PUBLISHED", created: at("11-20"), note: "Sends replies; rate limited.", spec: { description: "Sorts mail and sends approved replies.", instructions: "Sort incoming mail into billing, support and spam.\nDraft a reply and send it with send-email only when the user confirms.", modelProfile: mp("gpt-4o-mini-fast", "1.0.0"), tools: [mp("send-email", "1.0.0"), mp("search-sharepoint", "1.0.0")], policies: [mp("rate-standard", "1.0.0"), mp("pii-redaction", "1.0.0")], maxTurns: 6 } },
  ]);
  add("Agent", "vendor-onboarding", { displayName: "Vendor onboarding", description: "Guides procurement through new vendor checks.", owner: "procurement", labels: ["team=procurement"] }, [
    { v: "1.0.0", state: "PUBLISHED", created: at("11-03"), spec: { instructions: "Walk the user through the vendor onboarding checklist. Use lookup-vendor to avoid duplicates.", modelProfile: mp("gpt-4-1-standard", "1.0.0"), tools: [mp("lookup-vendor", "1.0.0")], policies: [mp("no-writes", "1.0.0")], maxTurns: 10 } },
    { v: "2.0.0", state: "DRAFT", created: at("11-28"), note: "Moves to the o3 reasoning profile.", spec: { instructions: "Walk the user through the vendor onboarding checklist. Use lookup-vendor to avoid duplicates. Explain each risk flag.", modelProfile: mp("o3-reasoning", "0.9.0"), tools: [mp("lookup-vendor", "1.0.0")], policies: [mp("no-writes", "1.0.0")], maxTurns: 14 } },
  ]);
  add("Agent", "contract-reviewer", { displayName: "Contract reviewer", description: "Flags risky clauses in supplier contracts.", owner: "legal-ops", labels: ["team=legal"] }, [
    { v: "1.0.0", state: "APPROVED", created: at("11-26"), note: "Ready to publish.", spec: { description: "Reviews contracts against the clause playbook.", instructions: "Read the contract and list clauses that differ from the playbook. Rate each risk low, medium or high.", modelProfile: mp("gpt-4-1-standard", "1.1.0"), tools: [mp("search-sharepoint", "1.0.0")], policies: [mp("no-writes", "1.0.0"), mp("pii-redaction", "1.0.0")], maxTurns: 12 } },
  ]);
  add("Agent", "hr-policy-helper", { displayName: "HR policy helper", description: "Answers employee questions from the HR handbook.", owner: "people-ops", labels: ["team=hr"] }, [
    { v: "1.0.0", state: "VALIDATED", created: at("12-01"), note: "Waiting for review.", spec: { instructions: "Answer questions using the HR handbook only. If unsure, point to the HR portal.", modelProfile: mp("gpt-4o-mini-fast", "1.0.0"), tools: [mp("search-sharepoint", "1.0.0")], policies: [mp("pii-redaction", "1.0.0"), mp("rate-standard", "1.0.0")], maxTurns: 6 } },
  ]);
  add("Agent", "ocr-legacy-bot", { displayName: "OCR legacy bot", description: "Old scanning assistant. Uses the revoked legacy-ocr tool.", owner: "finance-platform", labels: ["legacy"] }, [
    { v: "1.0.0", state: "PUBLISHED", created: at("09-20"), spec: { instructions: "Read scanned pages with legacy-ocr and summarise them.", modelProfile: mp("gpt-4-1-standard", "1.0.0"), tools: [mp("legacy-ocr", "1.0.0")], policies: [], maxTurns: 4 } },
  ]);

  /* ── Pool policy ────────────────────────────────────────────────────── */
  add("PoolPolicy", "invoice-assistant-pool", { displayName: "Invoice assistant pool", description: "Warm pool for the invoice assistant in prod.", owner: "ai-platform", labels: [] }, [
    { v: "1.0.0", state: "PUBLISHED", created: at("10-20"), author: ADMIN, spec: { agent: mp("invoice-assistant", "1.0.0"), minWarm: 1, maxConcurrent: 20, idleTimeoutSeconds: 900 } },
  ]);

  /* ── Releases and aliases ───────────────────────────────────────────── */
  const prodBindings = { "sharepoint-connector": { connectionId: "conn-sp-prod" }, "outlook-connector": { connectionId: "conn-mail-prod" } };
  const release = (key: string, environment: Release["environment"], roots: Ref[], created: string, extra: Partial<Release> = {}) => {
    const { versions } = closureOf(db, roots);
    const item: Release = {
      releaseId: uuidFrom(`release/${key}`), environment, items: versions.map(releaseItemOf), manifestDigest: "",
      runtimeProfile: "python-agent-runtime-v1", bindings: environment === "prod" ? prodBindings : { "sharepoint-connector": { connectionId: `conn-sp-${environment}` }, "outlook-connector": { connectionId: `conn-mail-${environment}` } },
      createdBy: KARTHIK, createdAt: created, ...extra,
    };
    item.manifestDigest = manifestDigestOf(item);
    db.releases.push(item);
    log("release.create", `Release/${item.releaseId}`, item.createdBy, created);
    emit("registry.release.created.v1", `Release/${item.releaseId}`, created, { releaseId: item.releaseId, environment, manifestDigest: item.manifestDigest, itemCount: item.items.length });
    return item;
  };
  const A = (name: string, version: string): Ref => ({ kind: "Agent", name, version });

  const r1 = release("prod-1", "prod", [A("invoice-assistant", "1.0.0"), A("email-triage", "1.0.0")], at("11-10", "14:00"), { notes: "First production release." });
  const r4 = release("dev-old", "dev", [A("email-triage", "1.0.0")], at("11-12"), { notes: "Dev build with a wrong mailbox binding." });
  const r6 = release("test-ocr", "test", [A("ocr-legacy-bot", "1.0.0")], at("11-15"), { notes: "OCR bot for regression tests." });
  const r3 = release("dev-2", "dev", [A("invoice-assistant", "1.1.0"), A("vendor-onboarding", "1.0.0")], at("11-20"), { notes: "Dev: invoice 1.1 and vendor onboarding." });
  const r5 = release("prod-2", "prod", [A("invoice-assistant", "1.0.0"), A("email-triage", "2.0.0"), { kind: "PoolPolicy", name: "invoice-assistant-pool", version: "1.0.0" }], at("11-24", "15:00"), { notes: "Email triage 2.0 with send-email." });
  const r2 = release("stg-1", "stg", [A("invoice-assistant", "1.1.0"), A("email-triage", "2.0.0"), A("vendor-onboarding", "1.0.0")], at("11-28"), { notes: "stg candidate for December." });
  release("prod-3", "prod", [A("invoice-assistant", "1.1.0"), A("email-triage", "2.0.0")], at("12-01", "11:00"), { notes: "Sealed, not promoted yet: invoice assistant 1.1." });

  r4.revokedAt = at("11-13"); r4.revokedReason = "Wrong mailbox binding sent test mail to customers.";
  db.epoch++;
  log("release.revoke", `Release/${r4.releaseId}`, SEC, r4.revokedAt);
  emit("registry.release.revoked.v1", `Release/${r4.releaseId}`, r4.revokedAt, { releaseId: r4.releaseId, environment: "dev", manifestDigest: r4.manifestDigest, reason: r4.revokedReason });

  const alias = (environment: Release["environment"], name: string, history: Release[], times: string[]) => {
    history.forEach((item, index) => {
      log("alias.move", `Alias/${environment}/${name}`, KARTHIK, times[index]);
      emit("registry.alias.promoted.v1", `Alias/${environment}/${name}`, times[index], { environment, alias: name, releaseId: item.releaseId, previousReleaseId: history[index - 1]?.releaseId ?? null, revision: index + 1 });
    });
    db.aliases.push({ environment, alias: name, releaseId: history[history.length - 1].releaseId, revision: history.length, updatedBy: KARTHIK, updatedAt: times[times.length - 1] });
  };
  alias("prod", "live", [r1, r5], [at("11-10", "15:00"), at("11-24", "16:00")]);
  alias("stg", "live", [r2], [at("11-28", "10:00")]);
  alias("dev", "live", [r4, r3], [at("11-12", "10:00"), at("11-20", "10:00")]);
  alias("test", "live", [r6], [at("11-15", "10:00")]);

  // Rejected attempts, as the audit trail records them.
  log("version.validate", "Agent/vendor-onboarding@2.0.0", PRIYA, at("11-28", "11:00"), "rejected");
  log("version.approve", "Agent/hr-policy-helper@1.0.0", PRIYA, at("12-01", "12:00"), "rejected");
  const vendor2 = db.versions.find((item) => item.name === "vendor-onboarding" && item.version === "2.0.0")!;
  vendor2.validation = { ok: false, at: at("11-28", "11:00"), issues: [{ code: "DEPENDENCY_NOT_PUBLISHED", path: "dependencies.0", message: "ModelProfile o3-reasoning@0.9.0 is APPROVED, not PUBLISHED. Publish it first." }] };

  db.audit = audit.sort((a, b) => a.at.localeCompare(b.at));
  db.changes = changes.sort((a, b) => a.time.localeCompare(b.time));
  // Keep the epoch readable in the seed: three older revokes plus legacy-ocr and the dev release.
  db.epoch = Math.max(db.epoch, 5);
  return db;
}
