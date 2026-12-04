import type { OptionType } from "../constants";
import { IdempotencyKey } from "../idempotency-key";
import type {
  CreateShipmentParams,
  CreateShipmentResponse,
  DeliveryOption,
  IdempotentOptions,
  TassiRecord,
} from "../types";
import { assertPositiveId, validateShipmentParams } from "../validation";
import { Resource } from "./resource";

export class Shipments extends Resource {
  /** Creates the shipment and returns its delivery options. international: requires an HS code per item. */
  async create(
    params: CreateShipmentParams,
    options: IdempotentOptions & { international?: boolean } = {},
  ): Promise<CreateShipmentResponse> {
    validateShipmentParams(params, options.international ?? false);

    return this.transport.request("POST", "/shipments", {
      body: params,
      idempotencyKey: options.idempotencyKey ?? IdempotencyKey.random(),
    });
  }

  /** Picks an option and holds its price on the wallet. */
  async confirm(routeId: number, options: IdempotentOptions = {}): Promise<TassiRecord> {
    return this.transport.request("POST", "/shipments/confirm", {
      body: { route_id: assertPositiveId(routeId) },
      idempotencyKey: options.idempotencyKey ?? IdempotencyKey.random(),
    });
  }

  /** Cancels before the parcel leaves; the funds are released. */
  async cancel(id: number, options: IdempotentOptions & { reason?: string } = {}): Promise<TassiRecord> {
    return this.transport.request("POST", `/shipments/${assertPositiveId(id)}/cancel`, {
      body: options.reason !== undefined ? { reason: options.reason } : undefined,
      idempotencyKey: options.idempotencyKey ?? IdempotencyKey.random(),
    });
  }

  async get(id: number): Promise<{ package: TassiRecord }> {
    return this.transport.request("GET", `/packages/${assertPositiveId(id)}`);
  }

  async search(
    options: { query?: string; page?: number; perPage?: number } = {},
  ): Promise<{ data: TassiRecord[]; pagination: TassiRecord }> {
    return this.transport.request("GET", "/shipments/search", {
      query: { q: options.query, page: options.page, per_page: options.perPage },
    });
  }

  /** The delivery option of one type in a create() response. Never charge its `cost`. */
  static findOption(response: CreateShipmentResponse, optionType: OptionType): DeliveryOption | undefined {
    return response.delivery_options?.find((option) => option.option_type === optionType);
  }
}
