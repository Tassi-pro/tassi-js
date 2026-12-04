/**
 * Error classes, named like the PHP library: TassiNotFoundError ↔ NotFoundException.
 *
 * TassiError
 * ├── TassiApiError (the API answered with an error status)
 * │   ├── TassiInvalidRequestError 400        ├── TassiUnprocessableEntityError 422
 * │   ├── TassiAuthenticationError 401        ├── TassiRateLimitError 429
 * │   ├── TassiPermissionError 403            └── TassiServerError 5xx
 * │   ├── TassiNotFoundError 404
 * │   └── TassiConflictError 409
 * │       └── TassiIdempotencyError 409, request sent with an Idempotency-Key
 * ├── TassiNetworkError (no answer after the retries)
 * ├── TassiInvalidParametersError (rejected before the call)
 * └── TassiSignatureVerificationError (webhook)
 */

/** Parent of every error raised by the library. */
export class TassiError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = new.target.name;
  }
}

export type TassiErrorKind =
  | "invalid_request"
  | "authentication"
  | "permission"
  | "not_found"
  | "conflict"
  | "idempotency"
  | "unprocessable"
  | "rate_limit"
  | "server"
  | "other";

/** The API answered with an error status. API format: {message, errors, model}. */
export class TassiApiError extends TassiError {
  readonly kind: TassiErrorKind = "other";

  constructor(
    message: string,
    readonly status: number,
    readonly messages: string[] = [],
    readonly errors: Record<string, unknown> = {},
    readonly responseBody = "",
  ) {
    super(message);
  }

  /** True when the same request may succeed later. */
  get isTemporary(): boolean {
    return false;
  }

  static fromResponse(status: number, body: string, withIdempotencyKey = false): TassiApiError {
    const { messages, errors } = parseErrorBody(body);
    const summary = messages.length > 0 ? messages.join("; ") : `HTTP error ${status} returned by the Tassi API`;
    // The details carry the real reason: "Package invalid" alone says nothing.
    const details = errorDetails(errors);
    const message = details.length > 0 ? `${summary}: ${details.join("; ")}` : summary;
    const ErrorClass = errorClassFor(status, withIdempotencyKey);

    return new ErrorClass(message, status, messages, errors, body);
  }
}

export class TassiInvalidRequestError extends TassiApiError {
  override readonly kind = "invalid_request";
}

export class TassiAuthenticationError extends TassiApiError {
  override readonly kind = "authentication";
}

export class TassiPermissionError extends TassiApiError {
  override readonly kind = "permission";
}

export class TassiNotFoundError extends TassiApiError {
  override readonly kind = "not_found";
}

/** The current state forbids the operation (e.g. a disabled webhook endpoint). */
export class TassiConflictError extends TassiApiError {
  override readonly kind: TassiErrorKind = "conflict";
}

/** The same Idempotency-Key is still being processed: retry later with the same key. */
export class TassiIdempotencyError extends TassiConflictError {
  override readonly kind = "idempotency";

  override get isTemporary(): boolean {
    return true;
  }
}

/** Business rule: no route, insufficient funds… */
export class TassiUnprocessableEntityError extends TassiApiError {
  override readonly kind = "unprocessable";
}

export class TassiRateLimitError extends TassiApiError {
  override readonly kind = "rate_limit";

  override get isTemporary(): boolean {
    return true;
  }
}

export class TassiServerError extends TassiApiError {
  override readonly kind = "server";

  override get isTemporary(): boolean {
    return true;
  }
}

/**
 * No answer: network down or timeout, after the retries.
 * A creation may have succeeded: retry with the same idempotency key.
 */
export class TassiNetworkError extends TassiError {}

/** Parameters rejected before the call. `problems` lists them all, in plain words. */
export class TassiInvalidParametersError extends TassiError {
  constructor(readonly problems: string[]) {
    super(problems.join(" "));
  }
}

/** Webhook signature missing, invalid or too old. */
export class TassiSignatureVerificationError extends TassiError {}

type ApiErrorClass = new (...args: ConstructorParameters<typeof TassiApiError>) => TassiApiError;

const CLASS_BY_STATUS: Record<number, ApiErrorClass> = {
  400: TassiInvalidRequestError,
  401: TassiAuthenticationError,
  403: TassiPermissionError,
  404: TassiNotFoundError,
  422: TassiUnprocessableEntityError,
  429: TassiRateLimitError,
};

function errorClassFor(status: number, withIdempotencyKey: boolean): ApiErrorClass {
  if (status === 409) return withIdempotencyKey ? TassiIdempotencyError : TassiConflictError;
  if (status >= 500) return TassiServerError;

  return CLASS_BY_STATUS[status] ?? TassiApiError;
}

function parseErrorBody(body: string): { messages: string[]; errors: Record<string, unknown> } {
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    // Non-JSON body (an HTML error page, for instance): the default message is used.
    return { messages: [], errors: {} };
  }
  if (!isRecord(data)) return { messages: [], errors: {} };

  return { messages: readMessages(data.message), errors: isRecord(data.errors) ? data.errors : {} };
}

/** {base: ["…"], weight: ["…"]} → ["…", "weight: …"]. */
function errorDetails(errors: Record<string, unknown>): string[] {
  return Object.entries(errors).flatMap(([field, raw]) =>
    readMessages(raw).map((detail) => (field === "base" ? detail : `${field}: ${detail}`)),
  );
}

function readMessages(raw: unknown): string[] {
  if (typeof raw === "string") return [raw];
  if (!Array.isArray(raw)) return [];

  return raw.filter((message) => ["string", "number", "boolean"].includes(typeof message)).map(String);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
