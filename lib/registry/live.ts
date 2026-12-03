import type { CallerContext, RegistryApi } from "./api";
import { RegistryError } from "./errors";
import type { ApiSuccess, ErrorResponse } from "./types";

/**
 * Real HTTP client for NEXT_PUBLIC_REGISTRY_MODE=live. Same shape as the API guide's wrapper:
 * unwraps the envelope, throws RegistryError with the 10-digit code, sends Idempotency-Key on creates.
 *
 * Token: the guide asks the backend team to confirm whether the browser calls the Registry directly
 * or through the portal backend. Until then this reads a token from getToken(); wire it to your auth.
 */
async function getToken(): Promise<string> {
  return process.env.NEXT_PUBLIC_REGISTRY_DEV_TOKEN ?? "";
}

export function createLiveApi(
  scope: { clientId: string; productLine: string; namespace: string },
  ctx: () => CallerContext,
): RegistryApi {
  const root = process.env.NEXT_PUBLIC_REGISTRY_URL ?? "";
  const base = `${root}/v1/clients/${scope.clientId}/products/${scope.productLine}/namespaces/${scope.namespace}`;

  async function call<T>(method: string, path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
    const res = await fetch(base + path, {
      method,
      headers: {
        Authorization: `Bearer ${await getToken()}`,
        "X-Initiating-Principal": ctx().actor,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 204) return undefined as T;
    const payload = await res.json();
    if (!res.ok) throw new RegistryError(res.status, payload as ErrorResponse);
    return (payload as ApiSuccess<T>).data;
  }

  const qs = (params: object) => {
    const search = new URLSearchParams();
    Object.entries(params as Record<string, unknown>).forEach(([key, value]) => { if (value !== undefined && value !== "") search.set(key, String(value)); });
    const text = search.toString();
    return text ? `?${text}` : "";
  };
  const v = (entryId: string, version: string) => `/entries/${entryId}/versions/${encodeURIComponent(version)}`;

  return {
    getCapabilities: () => call("GET", "/registry-capabilities"),
    listEntries: (q = {}) => call("GET", `/entries${qs(q)}`),
    getEntry: (id) => call("GET", `/entries/${id}`),
    updateEntry: (id, body) => call("PATCH", `/entries/${id}`, body),
    deleteEntry: (id) => call("DELETE", `/entries/${id}`),
    createAgent: (body, key) => call("POST", "/agents", body, key),
    listVersions: (id, q = {}) => call("GET", `/entries/${id}/versions${qs(q)}`),
    getVersion: (id, ver) => call("GET", v(id, ver)),
    createVersion: (id, body, key) => call("POST", `/entries/${id}/versions`, body, key),
    updateVersion: (id, ver, body) => call("PATCH", v(id, ver), body),
    listDependents: (id, ver) => call("GET", `${v(id, ver)}/dependents`),
    validateVersion: (id, ver, body = {}) => call("POST", `${v(id, ver)}/validations`, body),
    approveVersion: (id, ver, body = {}) => call("POST", `${v(id, ver)}/approvals`, body),
    publishVersion: (id, ver, body = {}) => call("POST", `${v(id, ver)}/publications`, body),
    deprecateVersion: (id, ver, body = {}) => call("POST", `${v(id, ver)}/deprecations`, body),
    retireVersion: (id, ver, body = {}) => call("POST", `${v(id, ver)}/retirements`, body),
    revokeVersion: (id, ver, body) => call("POST", `${v(id, ver)}/revocations`, body),
    listReleases: (q = {}) => call("GET", `/releases${qs(q)}`),
    getRelease: (id) => call("GET", `/releases/${id}`),
    createRelease: (body, key) => call("POST", "/releases", body, key),
    revokeRelease: (id, body) => call("POST", `/releases/${id}/revocations`, body),
    getAlias: (env, alias) => call("GET", `/environments/${env}/aliases/${alias}`),
    moveAlias: (env, alias, body) => call("PUT", `/environments/${env}/aliases/${alias}`, body),
    resolve: (body) => call("POST", "/resolutions", body),
    admit: (body) => call("POST", "/admissions", body),
    listAuditEvents: (q = {}) => call("GET", `/audit-events${qs(q)}`),
    listChanges: (q = {}) => call("GET", `/changes${qs(q)}`),
  };
}
