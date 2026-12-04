import { IdempotencyKey } from "../idempotency-key";
import type { IdempotentOptions, TassiRecord } from "../types";
import { assertPositiveId } from "../validation";
import { Resource } from "./resource";

const PATH = "/marketplace_module/pickup_points";

export class PickupPoints extends Resource {
  /** serviceableOnly: only the points a carrier currently serves. */
  async list(options: { page?: number; serviceableOnly?: boolean } = {}): Promise<{ pickup_points: TassiRecord[] }> {
    return this.transport.request("GET", PATH, {
      query: { page: options.page, serviceable: options.serviceableOnly ? "1" : undefined },
    });
  }

  async get(id: number): Promise<{ pickup_point: TassiRecord }> {
    return this.transport.request("GET", `${PATH}/${assertPositiveId(id)}`);
  }

  /** name, address, city and country_id are required. Give latitude and longitude. */
  async create(pickupPoint: TassiRecord, options: IdempotentOptions = {}): Promise<{ pickup_point: TassiRecord }> {
    return this.transport.request("POST", PATH, {
      body: { pickup_point: pickupPoint },
      idempotencyKey: options.idempotencyKey ?? IdempotencyKey.random(),
    });
  }

  async update(id: number, pickupPoint: TassiRecord): Promise<{ pickup_point: TassiRecord }> {
    // A PUT sets the same values again: safe to replay.
    return this.transport.request("PUT", `${PATH}/${assertPositiveId(id)}`, {
      body: { pickup_point: pickupPoint },
      retryable: true,
    });
  }

  async delete(id: number): Promise<TassiRecord> {
    return this.transport.request("DELETE", `${PATH}/${assertPositiveId(id)}`, { retryable: true });
  }
}
