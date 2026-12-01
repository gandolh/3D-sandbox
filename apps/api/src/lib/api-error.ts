export const ERROR_STATUS = {
  invalid_id: 400,
  invalid_precondition: 400,
  invalid_json: 400,
  bad_request: 400,
  not_found: 404,
  stale: 409,
  exists: 409,
  too_large: 413,
  invalid_document: 422,
  internal: 500,
} as const satisfies Record<string, number>;

export type ErrorCode = keyof typeof ERROR_STATUS;

export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(code: ErrorCode, message: string, details: Readonly<Record<string, unknown>> = {}) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.details = details;
  }
}
