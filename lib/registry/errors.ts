import type { ErrorResponse } from "./types";

/** The Registry error registry (API guide section 11). Branch on errorCode, never on the message. */
export const ERRORS = {
  VALIDATION_FAILED: { code: 1001500001, http: 400, message: "The request failed validation." },
  UNAUTHENTICATED: { code: 1001500002, http: 401, message: "Authentication credentials are missing or invalid." },
  ROUTE_NOT_FOUND: { code: 1001500004, http: 404, message: "The requested endpoint does not exist." },
  INVALID_CURSOR: { code: 1001500007, http: 400, message: "The cursor is not valid for this request. Start again without a cursor." },
  PAYLOAD_TOO_LARGE: { code: 1001500008, http: 413, message: "The request body exceeds the maximum allowed size." },
  FORBIDDEN: { code: 1001500013, http: 403, message: "You are not allowed to perform this action." },
  CONFLICT: { code: 1001500019, http: 409, message: "The request conflicts with the current state." },
  IDEMPOTENCY_KEY_CONFLICT: { code: 1001500020, http: 409, message: "The Idempotency-Key was used with a different request." },
  OPERATION_IN_PROGRESS: { code: 1001500021, http: 409, message: "The same operation is in progress." },
  SERVICE_UNAVAILABLE: { code: 1001500053, http: 503, message: "The service is temporarily unavailable." },
  INTERNAL_ERROR: { code: 1001500999, http: 500, message: "An unexpected internal server error occurred." },

  ENTRY_NOT_FOUND: { code: 1001501001, http: 404, message: "The entry was not found." },
  ENTRY_ALREADY_EXISTS: { code: 1001501002, http: 409, message: "An entry with this kind and name already exists in the namespace." },
  VERSION_NOT_FOUND: { code: 1001501003, http: 404, message: "The version was not found." },
  VERSION_ALREADY_EXISTS: { code: 1001501004, http: 409, message: "This version already exists for the entry." },
  VERSION_REVISION_MISMATCH: { code: 1001501005, http: 409, message: "The version changed since you read it. Reload it and try again." },
  SPEC_TOO_LARGE: { code: 1001501006, http: 413, message: "The version body exceeds the maximum allowed size." },
  ENTRY_REVISION_MISMATCH: { code: 1001501007, http: 409, message: "The entry changed since you read it. Reload it and try again." },
  ENTRY_IN_USE: { code: 1001501008, http: 409, message: "The entry is still in use and cannot be deleted." },

  INVALID_STATE_TRANSITION: { code: 1001502001, http: 409, message: "The version is not in a state that allows this action." },
  VERSION_VALIDATION_FAILED: { code: 1001502002, http: 400, message: "The version did not pass validation." },
  SEPARATE_APPROVER_REQUIRED: { code: 1001502003, http: 403, message: "The author or last editor of a version cannot approve it." },
  VERSION_ON_HOLD: { code: 1001502004, http: 409, message: "The version is still pinned by a live release and cannot be retired." },

  RELEASE_NOT_FOUND: { code: 1001503001, http: 404, message: "The release was not found." },
  RELEASE_INCOMPLETE: { code: 1001503002, http: 400, message: "The release is missing dependencies of its items." },
  RELEASE_ITEM_NOT_RELEASABLE: { code: 1001503003, http: 409, message: "Only published versions can be released." },
  RELEASE_DUPLICATE_ITEM: { code: 1001503004, http: 400, message: "A release can hold only one version of each entry." },
  ALIAS_NOT_FOUND: { code: 1001503005, http: 404, message: "The alias was not found." },
  ALIAS_REVISION_MISMATCH: { code: 1001503006, http: 409, message: "The alias moved since you read it. Reload it and try again." },
  ENVIRONMENT_MISMATCH: { code: 1001503007, http: 400, message: "The release belongs to another environment." },
  RELEASE_REVOKED: { code: 1001503008, http: 409, message: "The release was revoked." },

  RELEASE_REVOKED_CONTENT: { code: 1001504001, http: 409, message: "The release contains revoked content." },
} as const;

export type ErrorName = keyof typeof ERRORS;

const NAME_BY_CODE = new Map<number, ErrorName>(
  (Object.keys(ERRORS) as ErrorName[]).map((name) => [ERRORS[name].code, name]),
);

export class RegistryError extends Error {
  constructor(public status: number, public body: ErrorResponse) {
    super(body.message);
  }
  get code() { return this.body.errorCode; }
  get name(): string { return NAME_BY_CODE.get(this.body.errorCode) ?? "UNKNOWN_ERROR"; }
  is(name: ErrorName) { return this.body.errorCode === ERRORS[name].code; }
}

export function errorName(code: number): string {
  return NAME_BY_CODE.get(code) ?? "UNKNOWN_ERROR";
}

/** Short text for a toast. Validation issues and field errors are shown by the screens themselves. */
export function describeError(error: unknown): string {
  if (error instanceof RegistryError) return `${error.body.message} (${error.name})`;
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}
