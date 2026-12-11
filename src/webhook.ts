/**
 * Verification of Tassi webhooks.
 *
 * Header format: "Tassi-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256>".
 * The HMAC covers "<t>.<raw body>", so the RAW body must be verified, before any JSON.parse.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

import { TassiInvalidParametersError, TassiSignatureVerificationError } from "./errors";

const DEFAULT_TOLERANCE_SECONDS = 5 * 60;

export interface TassiEvent {
  id: number;
  type: string;
  created_at: string;
  data: { object: Record<string, unknown> };
  [key: string]: unknown;
}

export interface WebhookVerifyOptions {
  /** Maximum accepted gap between t and now, in seconds (5 min by default). */
  toleranceSeconds?: number;
  /** Current time in Unix seconds (for tests). */
  now?: number;
}

interface ParsedSignatureHeader {
  timestamp: number;
  signatures: string[];
}

function sign(payload: string, timestamp: number, secret: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
}

/**
 * Verifies a webhook signature. Pass the RAW body, before any JSON.parse.
 * secrets: one secret, or [old, new] during a rotation.
 */
function verify(
  payload: string,
  header: string | null | undefined,
  secrets: string | string[],
  options: WebhookVerifyOptions = {},
): void {
  const candidateSecrets = (Array.isArray(secrets) ? secrets : [secrets]).filter(Boolean);
  // A configuration error, not a bad signature: never answer it as a forged webhook.
  if (candidateSecrets.length === 0) throw new TassiInvalidParametersError(["No webhook secret provided."]);

  const { timestamp, signatures } = parseSignatureHeader(header);
  assertFreshTimestamp(timestamp, options);

  const matches = candidateSecrets.some((secret) =>
    signatures.some((signature) => hexEquals(signature, sign(payload, timestamp, secret))),
  );
  if (!matches) {
    throw new TassiSignatureVerificationError(
      "Invalid signature: wrong secret, or body modified before verification (the raw body is required).",
    );
  }
}

/** Verifies, then decodes the event. */
function constructEvent(
  payload: string,
  header: string | null | undefined,
  secrets: string | string[],
  options: WebhookVerifyOptions = {},
): TassiEvent {
  verify(payload, header, secrets, options);

  let event: unknown;
  try {
    event = JSON.parse(payload);
  } catch (error) {
    throw new TassiSignatureVerificationError("Unreadable webhook body.", { cause: error });
  }
  if (!event || typeof event !== "object" || !("id" in event) || !("type" in event)) {
    throw new TassiSignatureVerificationError("The webhook body is not a Tassi event.");
  }

  return event as TassiEvent;
}

/** Verifies webhook signatures and builds events. */
export const Webhook = {
  /** Default gap accepted between the signature timestamp and now, in seconds (5 minutes). */
  DEFAULT_TOLERANCE: DEFAULT_TOLERANCE_SECONDS,
  constructEvent,
  verify,
  sign,
  /** Builds a Tassi-Signature header value, to test your own webhook handler. */
  signatureHeader(payload: string, timestamp: number, secret: string): string {
    return `t=${timestamp},v1=${sign(payload, timestamp, secret)}`;
  },
} as const;

function parseSignatureHeader(header: string | null | undefined): ParsedSignatureHeader {
  let timestamp: number | null = null;
  const signatures: string[] = [];

  for (const part of (header ?? "").split(",")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;

    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key === "t" && /^\d+$/.test(value)) timestamp = Number(value);
    else if (key === "v1" && value !== "") signatures.push(value.toLowerCase());
  }

  if (timestamp === null || signatures.length === 0) {
    throw new TassiSignatureVerificationError("Tassi-Signature header missing or malformed.");
  }

  return { timestamp, signatures };
}

/** Rejects replayed or delayed webhooks. */
function assertFreshTimestamp(timestamp: number, options: WebhookVerifyOptions): void {
  const now = options.now ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > (options.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS)) {
    throw new TassiSignatureVerificationError(
      "Timestamp out of tolerance: webhook too old, replayed, or server clock skewed.",
    );
  }
}

/** Constant-time comparison, so the response time leaks nothing about the expected signature. */
function hexEquals(receivedHex: string, expectedHex: string): boolean {
  const received = Buffer.from(receivedHex, "hex");
  const expected = Buffer.from(expectedHex, "hex");

  // timingSafeEqual requires two buffers of the same length.
  return received.length === expected.length && timingSafeEqual(received, expected);
}
