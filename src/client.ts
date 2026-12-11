/**
 * Entry point. One client per Tassi account, no global state. Server-side only: it needs your secret key.
 */
import { Environment } from "./constants";
import { TassiInvalidParametersError } from "./errors";
import { IdempotencyKey } from "./idempotency-key";
import { HttpTransport, type RequestOptions } from "./http/transport";
import { Labels } from "./resources/labels";
import { PickupPoints } from "./resources/pickup-points";
import { Rates } from "./resources/rates";
import { Shipments } from "./resources/shipments";
import { Tracking } from "./resources/tracking";
import { WebhookEndpoints } from "./resources/webhook-endpoints";
import { Wallet } from "./resources/wallet";
import type { TassiRecord } from "./types";
import { VERSION } from "./version";

export const SECRET_KEY_PREFIX = "tassi_sec_";
export const SANDBOX_URL = "https://sandbox-api.tassi.pro";
export const PRODUCTION_URL = "https://api.tassi.pro";
export const DEFAULT_TIMEOUT_MS = 10_000;
export const DEFAULT_MAX_RETRIES = 2;

const BASE_URLS: Record<Environment, string> = {
  [Environment.SANDBOX]: SANDBOX_URL,
  [Environment.PRODUCTION]: PRODUCTION_URL,
};

export interface TassiClientOptions {
  /** Your secret key (tassi_sec_…). Read it from the environment. */
  apiKey: string;
  /** "sandbox" (default) or "production". */
  environment?: Environment;
  /** Timeout per request, in milliseconds (10 s by default). */
  timeoutMs?: number;
  /** Retries on network errors, 429 and 5xx (2 by default). Writes are retried only with an idempotency key. */
  maxRetries?: number;
  /** Replaces the global fetch (proxy, custom agent, tests). */
  fetch?: typeof fetch;
  /** Appended to the User-Agent, e.g. "my-plugin/1.2.0". */
  userAgentSuffix?: string;
  /** @internal Overrides the API URL (Tassi staging, tests). */
  baseUrl?: string;
  /** @internal Replaces the wait between two attempts (tests). */
  sleep?: (ms: number) => Promise<void>;
}

/** A secret key, with no inner space or line break (it would end up, in clear, in a header error). */
export function isSecretApiKey(apiKey: string): boolean {
  const key = apiKey.trim();

  return key.startsWith(SECRET_KEY_PREFIX) && /^[A-Za-z0-9_-]+$/.test(key);
}

export class TassiClient {
  readonly rates: Rates;
  readonly shipments: Shipments;
  readonly labels: Labels;
  readonly tracking: Tracking;
  readonly pickupPoints: PickupPoints;
  readonly webhookEndpoints: WebhookEndpoints;
  readonly wallet: Wallet;

  private readonly transport: HttpTransport;

  constructor(options: TassiClientOptions) {
    const apiKey = options.apiKey.trim();
    if (!isSecretApiKey(apiKey)) {
      throw new TassiInvalidParametersError(['Invalid API key: only a secret key "tassi_sec_…" is accepted.']);
    }

    const environment = options.environment ?? Environment.SANDBOX;
    if (!Object.hasOwn(BASE_URLS, environment)) {
      throw new TassiInvalidParametersError(['environment must be "sandbox" or "production".']);
    }

    const baseUrl = (options.baseUrl ?? BASE_URLS[environment]).replace(/\/+$/, "");
    if (!baseUrl.startsWith("https://")) throw new TassiInvalidParametersError(["baseUrl must be an https URL."]);

    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    if (!(timeoutMs > 0)) throw new TassiInvalidParametersError(["timeoutMs must be positive."]);

    const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    if (!Number.isInteger(maxRetries) || maxRetries < 0) {
      throw new TassiInvalidParametersError(["maxRetries must be a non-negative integer."]);
    }

    this.transport = new HttpTransport({
      apiKey,
      baseUrl,
      userAgent: [`tassi-js/${VERSION}`, `Node/${process.versions.node}`, options.userAgentSuffix]
        .filter(Boolean)
        .join(" "),
      timeoutMs,
      maxRetries,
      fetch: options.fetch ?? fetch,
      sleep: options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))),
    });

    this.rates = new Rates(this.transport);
    this.shipments = new Shipments(this.transport);
    this.labels = new Labels(this.transport);
    this.tracking = new Tracking(this.transport);
    this.pickupPoints = new PickupPoints(this.transport);
    this.webhookEndpoints = new WebhookEndpoints(this.transport);
    this.wallet = new Wallet(this.transport);
  }

  /** Direct call to an operation the library does not expose yet. */
  async request<T = TassiRecord>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    if (options.idempotencyKey !== undefined) IdempotencyKey.check(options.idempotencyKey);

    return this.transport.request<T>(method.toUpperCase(), `/${path.replace(/^\/+/, "")}`, options);
  }
}
