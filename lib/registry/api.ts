import type {
  Admission, AdmissionRequest, Alias, AuditEventPage, AuditQuery, ChangePage, CreateAgentRequest, CreateReleaseRequest,
  CreateVersionRequest, Entry, EntryWithVersion, Environment, ListQuery, MoveAliasRequest, Page, RegistryCapabilities,
  RegistryRole, Release, Resolution, ResolveRequest, RevokeRequest, TransitionRequest, UpdateEntryRequest,
  UpdateVersionRequest, Version, VersionSummary,
} from "./types";
import { createMockApi } from "./mock/server";
import { createLiveApi } from "./live";

/** Who is making the call. In live mode it becomes X-Initiating-Principal; the token carries the roles. */
export interface CallerContext {
  actor: string;
  roles: RegistryRole[];
  callerType?: "user" | "service";
}

/** Every Registry operation the Agents module uses, one function per endpoint (see the API guide). */
export interface RegistryApi {
  // Discovery
  getCapabilities(): Promise<RegistryCapabilities>;
  // Entries
  listEntries(query?: ListQuery): Promise<Page<Entry>>;
  getEntry(entryId: string): Promise<Entry>;
  updateEntry(entryId: string, body: UpdateEntryRequest): Promise<Entry>;
  deleteEntry(entryId: string): Promise<void>;
  // Per-kind create (POST /agents)
  createAgent(body: CreateAgentRequest, idempotencyKey: string): Promise<EntryWithVersion>;
  // Versions
  listVersions(entryId: string, query?: { page?: number; limit?: number }): Promise<Page<VersionSummary>>;
  getVersion(entryId: string, version: string): Promise<Version>;
  createVersion(entryId: string, body: CreateVersionRequest, idempotencyKey: string): Promise<Version>;
  updateVersion(entryId: string, version: string, body: UpdateVersionRequest): Promise<Version>;
  listDependents(entryId: string, version: string): Promise<Page<VersionSummary>>;
  // Lifecycle
  validateVersion(entryId: string, version: string, body?: TransitionRequest): Promise<Version>;
  approveVersion(entryId: string, version: string, body?: TransitionRequest): Promise<Version>;
  publishVersion(entryId: string, version: string, body?: TransitionRequest): Promise<Version>;
  deprecateVersion(entryId: string, version: string, body?: TransitionRequest): Promise<Version>;
  retireVersion(entryId: string, version: string, body?: TransitionRequest): Promise<Version>;
  revokeVersion(entryId: string, version: string, body: RevokeRequest): Promise<Version>;
  // Releases and aliases
  listReleases(query?: { environment?: Environment; page?: number; limit?: number }): Promise<Page<Release>>;
  getRelease(releaseId: string): Promise<Release>;
  createRelease(body: CreateReleaseRequest, idempotencyKey: string): Promise<Release>;
  revokeRelease(releaseId: string, body: { reason: string }): Promise<Release>;
  getAlias(environment: Environment, alias: string): Promise<Alias>;
  moveAlias(environment: Environment, alias: string, body: MoveAliasRequest): Promise<Alias>;
  // Runtime
  resolve(body: ResolveRequest): Promise<Resolution>;
  admit(body: AdmissionRequest): Promise<Admission>;
  // Audit and changes
  listAuditEvents(query?: AuditQuery): Promise<AuditEventPage>;
  listChanges(query?: { cursor?: string; limit?: number }): Promise<ChangePage>;
}

export const REGISTRY_MODE: "mock" | "live" = process.env.NEXT_PUBLIC_REGISTRY_MODE === "live" ? "live" : "mock";

export const SCOPE = {
  clientId: process.env.NEXT_PUBLIC_REGISTRY_CLIENT_ID || "client-acme",
  productLine: process.env.NEXT_PUBLIC_REGISTRY_PRODUCT_LINE || "docsai",
  namespace: process.env.NEXT_PUBLIC_REGISTRY_NAMESPACE || "default",
};

/**
 * The Registry has no "list aliases" route in v1: a screen reads the alias names it manages with GET.
 * These are the names the portal shows on the Environments page.
 */
export const MANAGED_ALIASES = ["live"] as const;
export const ENVIRONMENTS: Environment[] = ["dev", "test", "stg", "prod"];

let caller: CallerContext = { actor: "anonymous", roles: ["Registry.TenantContext", "Registry.Read"] };
export function setCaller(next: CallerContext) { caller = next; }
export function getCaller() { return caller; }

/** The client the screens use. `as` runs one call as another caller. */
export function registry(as?: CallerContext): RegistryApi {
  const ctx = () => as ?? caller;
  return REGISTRY_MODE === "live" ? createLiveApi(SCOPE, ctx) : createMockApi(SCOPE, ctx);
}

export function newIdempotencyKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
