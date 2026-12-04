import { randomUUID } from "node:crypto";

import { TassiInvalidParametersError } from "./errors";

const MAX_LENGTH = 255;

/**
 * Sending the same key again makes Tassi return the first result instead of creating a duplicate.
 */
export const IdempotencyKey = {
  MAX_LENGTH,

  random(): string {
    return randomUUID();
  },

  /**
   * Stable key for one step of an order: "order-1042-confirm".
   * After a 4xx error has been fixed, pass attempt = 2: the old key would replay the error for 24 h.
   */
  forOrder(orderReference: string, step: string, attempt = 1): string {
    const safe = orderReference.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");

    return IdempotencyKey.check(`order-${safe}-${step}${attempt > 1 ? `-${attempt}` : ""}`);
  },

  check(key: string): string {
    if (key === "" || key.length > MAX_LENGTH) {
      throw new TassiInvalidParametersError(["An Idempotency-Key must be between 1 and 255 characters long."]);
    }

    return key;
  },
} as const;
