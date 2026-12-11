import { IdempotencyKey } from "../idempotency-key";
import type { HttpTransport } from "../http/transport";
import type { IdempotentOptions } from "../types";

/** Parent of the API resources, like AbstractService in the PHP library. */
export abstract class Resource {
  constructor(protected readonly transport: HttpTransport) {}

  /** The given idempotency key, checked, or a random one. */
  protected key(options: IdempotentOptions): string {
    return options.idempotencyKey === undefined
      ? IdempotencyKey.random()
      : IdempotencyKey.check(options.idempotencyKey);
  }
}
