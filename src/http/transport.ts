/**
 * HTTP transport: authentication, timeouts, retries with backoff and error mapping.
 */
import { TassiApiError, TassiError, TassiNetworkError } from "../errors";

/** Statuses worth an automatic retry. 409 too, but only for a request sent with an Idempotency-Key. */
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

const BACKOFF_BASE_MS = 500;
const BACKOFF_MAX_MS = 8_000;
const BACKOFF_JITTER = 0.2;
const MAX_WAIT_MS = 30_000;

export type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
  query?: Record<string, QueryValue>;
  body?: unknown;
  idempotencyKey?: string;
  /** false for the public endpoints (tracking). */
  authenticated?: boolean;
  /** Default: GET, or a write sent with an Idempotency-Key. */
  retryable?: boolean;
}

export interface HttpTransportConfig {
  apiKey: string;
  baseUrl: string;
  userAgent: string;
  timeoutMs: number;
  maxRetries: number;
  fetch: typeof fetch;
  sleep: (ms: number) => Promise<void>;
}

export class HttpTransport {
  constructor(private readonly config: HttpTransportConfig) {}

  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const retryable = options.retryable ?? (method === "GET" || options.idempotencyKey !== undefined);
    const withKey = options.idempotencyKey !== undefined;
    const url = this.buildUrl(path, options.query);
    const headers = this.buildHeaders(options);
    const body = options.body !== undefined ? JSON.stringify(options.body) : undefined;

    for (let attempt = 1; ; attempt++) {
      const canRetry = retryable && attempt <= this.config.maxRetries;

      let response: Response;
      let text: string;
      try {
        response = await this.config.fetch(url, {
          method,
          headers,
          body,
          signal: AbortSignal.timeout(this.config.timeoutMs),
        });
        // Reading the body can time out or reset too: it follows the same rules.
        text = await response.text();
      } catch (error) {
        if (!canRetry) throw networkError(error);
        await this.waitBeforeRetry(attempt, null);
        continue;
      }

      if (response.ok) return parseJsonBody<T>(text);

      // A replayed DELETE answering 404: an earlier attempt deleted it, only its response was lost.
      if (response.status === 404 && method === "DELETE" && attempt > 1) return {} as T;

      const retryableStatus = RETRYABLE_STATUSES.has(response.status) || (response.status === 409 && withKey);
      if (!canRetry || !retryableStatus) throw TassiApiError.fromResponse(response.status, text, withKey);

      await this.waitBeforeRetry(attempt, response);
    }
  }

  private buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const url = new URL(this.config.baseUrl + path);
    for (const [name, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(name, String(value));
    }

    return url;
  }

  private buildHeaders({ body, idempotencyKey, authenticated = true }: RequestOptions): Record<string, string> {
    const headers: Record<string, string> = { Accept: "application/json", "User-Agent": this.config.userAgent };
    if (authenticated) headers.Authorization = `Bearer ${this.config.apiKey}`;
    if (idempotencyKey !== undefined) headers["Idempotency-Key"] = idempotencyKey;
    if (body !== undefined) headers["Content-Type"] = "application/json";

    return headers;
  }

  /** 0.5 s, 1 s, 2 s… capped at 8 s, ±20 % jitter; or the Retry-After delay when given. */
  private async waitBeforeRetry(attempt: number, response: Response | null): Promise<void> {
    const retryAfter = response?.headers.get("Retry-After");
    const delay =
      retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 : exponentialBackoffWithJitter(attempt);

    await this.config.sleep(Math.min(delay, MAX_WAIT_MS));
  }
}

function exponentialBackoffWithJitter(attempt: number): number {
  const backoff = Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** (attempt - 1));

  return backoff * (1 - BACKOFF_JITTER + Math.random() * 2 * BACKOFF_JITTER);
}

function parseJsonBody<T>(text: string): T {
  if (text.trim() === "") return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch (error) {
    throw new TassiError("Unreadable API response (invalid JSON).", { cause: error });
  }
}

function networkError(error: unknown): TassiNetworkError {
  const reason = error instanceof Error ? error.message : String(error);

  return new TassiNetworkError(`Cannot reach the Tassi API: ${reason}`, { cause: error });
}
