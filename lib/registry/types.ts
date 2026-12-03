// Types from the Registry Service API Guide, section 12 (generated from openapi/registry.v1.json).
// Dates are ISO 8601 strings. errorCode is a 10-digit number (PPP SS MM EEE).

export interface ResponseMetadata { correlationId: string; timestamp: string }
export interface ApiSuccess<T> { success: true; data: T; metadata: ResponseMetadata }
export interface ErrorResponse {
  errorCode: number;
  message: string;
  details?: Record<string, unknown>;
  correlationId: string;
}

export type Kind = "Connector" | "ModelProfile" | "Policy" | "Tool" | "Agent" | "PoolPolicy";
export type VersionState = "DRAFT" | "VALIDATED" | "APPROVED" | "PUBLISHED" | "DEPRECATED" | "REVOKED" | "RETIRED";
export type Environment = "dev" | "test" | "stg" | "prod";
export type RegistryRole =
  | "Registry.Read" | "Registry.Author" | "Registry.Approve" | "Registry.Publish" | "Registry.Admin"
  | "Registry.Resolve" | "Registry.Audit" | "Registry.TenantContext" | "Registry.SecurityOfficer";

export interface VersionRef { name: string; version: string }
export interface Ref { kind: Kind; name: string; version: string }

export interface ConnectorSpec { provider: string; description?: string; capabilities: string[] }
export interface ModelProfileSpec {
  provider: string;
  model: string;
  parameters?: { temperature?: number; topP?: number; maxOutputTokens?: number };
}
export interface PolicySpec {
  policyType: "content-safety" | "data-access" | "tool-use" | "rate";
  rules: { id: string; effect: "allow" | "deny"; condition: string }[];
}
export interface ToolSpec {
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  sideEffects: "none" | "read" | "write";
  timeoutMs?: number;
  connector?: VersionRef;
}
export interface AgentSpec {
  description?: string;
  instructions: string;
  modelProfile: VersionRef;
  tools?: VersionRef[];
  policies?: VersionRef[];
  maxTurns?: number;
}
export interface PoolPolicySpec { agent: VersionRef; minWarm?: number; maxConcurrent: number; idleTimeoutSeconds?: number }

export interface KindCapability { kind: Kind; description: string; dependsOn: Kind[]; specSchema: Record<string, unknown> }
export interface RegistryCapabilities {
  apiVersion: "v1";
  kinds: KindCapability[];
  lifecycle: { states: VersionState[]; editable: VersionState[]; revocable: VersionState[]; retirable: VersionState[] };
  environments: Environment[];
  limits: {
    specBytes: number; releaseItemsMax: number; resolveBatchMax: number; pageMax: number;
    feedPageMax: number; labelsMax: number; dependencyDepth: number;
  };
  events: { specVersion: "1.0"; types: EventType[] };
  admissionReasons: AdmissionReason[];
  roles: RegistryRole[];
}

export interface Entry {
  entryId: string;
  productLine: string;
  namespace: string;
  kind: Kind;
  name: string;
  displayName?: string;
  description?: string;
  owner?: string;
  labels?: string[];
  revision: number;
  createdBy: string;
  updatedBy?: string;
  lastPublishedVersion?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Page<T> { items: T[]; page: number; limit: number; total: number }

export interface UpdateEntryRequest {
  expectedRevision: number;
  displayName?: string;
  description?: string;
  owner?: string;
  labels?: string[];
}

export interface Dependency { kind: Kind; name: string; version: string; digest?: string }
export interface ValidationIssue {
  code: "SPEC_INVALID" | "DEPENDENCY_NOT_FOUND" | "DEPENDENCY_NOT_PUBLISHED";
  path: string;
  message: string;
}

export interface VersionSummary {
  versionId: string;
  entryId: string;
  kind: Kind;
  name: string;
  version: string;
  state: VersionState;
  revision: number;
  digest?: string;
  dependencies: Dependency[];
  changeNote?: string;
  validation?: { ok: boolean; issues: ValidationIssue[]; at: string };
  authoredBy: string;
  lastEditedBy: string;
  approvedBy?: string;
  approvedAt?: string;
  publishedBy?: string;
  publishedAt?: string;
  deprecatedAt?: string;
  revokedAt?: string;
  revokedReason?: string;
  retiredAt?: string;
  createdAt: string;
  updatedAt: string;
}
export type Version = VersionSummary & { spec: Record<string, unknown> };

export interface CreateVersionRequest { version: string; spec: Record<string, unknown>; changeNote?: string }
export interface UpdateVersionRequest { expectedRevision: number; spec?: Record<string, unknown>; changeNote?: string }
export interface TransitionRequest { expectedRevision?: number; comment?: string }
export interface RevokeRequest { reason: string; expectedRevision?: number }
export interface EntryWithVersion { entry: Entry; version: Version }

export interface CreateAgentRequest {
  name: string;
  displayName?: string;
  description?: string;
  owner?: string;
  labels?: string[];
  version: string;
  changeNote?: string;
  agentSpec: AgentSpec;
}

export interface ReleaseItem { entryId: string; versionId: string; kind: Kind; name: string; version: string; digest: string }
export type ReleaseBindings = Record<string, unknown>;
export interface Release {
  releaseId: string;
  environment: Environment;
  items: ReleaseItem[];
  manifestDigest: string;
  runtimeProfile?: string;
  bindings?: ReleaseBindings;
  notes?: string;
  createdBy: string;
  createdAt: string;
  revokedAt?: string;
  revokedReason?: string;
}
export interface CreateReleaseRequest {
  environment: Environment;
  items: Ref[];
  runtimeProfile?: string;
  bindings?: ReleaseBindings;
  notes?: string;
}

export interface Alias { environment: Environment; alias: string; releaseId: string; revision: number; updatedBy: string; updatedAt: string }
export interface MoveAliasRequest { releaseId: string; expectedRevision?: number }

export interface ResolvedItem { kind: Kind; name: string; version: string; digest: string; spec?: Record<string, unknown> }
export interface Resolution {
  environment: Environment;
  alias: string;
  aliasRevision: number;
  releaseId: string;
  manifestDigest: string;
  items: ResolvedItem[];
  runtimeBinding?: { runtimeProfile?: string; bindings?: ReleaseBindings };
  securityEpoch: number;
  resolvedAt: string;
}
export interface ResolveRequest { environment: Environment; alias: string; includeSpecs?: boolean }

export type AdmissionReason = "ADMITTED" | "UNKNOWN_DIGEST" | "REVOKED" | "DEPENDENCY_REVOKED" | "RETIRED";
export interface Admission {
  admitted: boolean;
  reason: AdmissionReason;
  digest: string;
  version?: Ref;
  deniedDigests: string[];
  securityEpoch: number;
}
export interface AdmissionRequest {
  digest: string;
  purpose?: "execute" | "dispatch";
  effect?: "read" | "write" | "unknown";
  executionId?: string;
  actionDigest?: string;
}

export type AuditAction =
  | "entry.create" | "entry.update" | "entry.delete" | "version.create" | "version.update" | "version.validate"
  | "version.approve" | "version.publish" | "version.deprecate" | "version.revoke" | "version.retire"
  | "release.create" | "release.revoke" | "alias.move";
export type AuditOutcome = "success" | "rejected";
export type CallerType = "user" | "service" | "agent";
export interface AuditEvent {
  action: AuditAction;
  resource: string;
  outcome: AuditOutcome;
  actor: string;
  principal: string;
  callerType: CallerType;
  appId?: string;
  agentId?: string;
  correlationId?: string;
  at: string;
}
export interface AuditQuery { action?: string; outcome?: string; actor?: string; resource?: string; from?: string; to?: string; limit?: number; cursor?: string }
export interface AuditEventPage { items: AuditEvent[]; nextCursor?: string }

export type EventType =
  | "registry.version.published.v1" | "registry.version.deprecated.v1" | "registry.version.revoked.v1"
  | "registry.version.retired.v1" | "registry.release.created.v1" | "registry.release.revoked.v1"
  | "registry.entry.updated.v1" | "registry.entry.deleted.v1" | "registry.alias.promoted.v1";
export interface ChangeEvent {
  specversion: "1.0";
  id: string;
  source: string;
  type: EventType;
  subject: string;
  time: string;
  datacontenttype: "application/json";
  data: Record<string, unknown>;
  correlationid?: string;
}
export interface ChangePage { items: ChangeEvent[]; nextCursor: string }

export interface ListQuery { kind?: Kind; page?: number; limit?: number }
