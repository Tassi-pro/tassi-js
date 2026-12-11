/**
 * Tassi API payloads. The main fields are typed; the API may return more.
 */
import type { LabelStatus, OptionType, WebhookEndpointStatus } from "./constants";

export interface Rate {
  option_type: OptionType;
  /** Amount to display and charge: Tassi commission included. */
  total_price: string;
  carrier_cost?: string;
  commission?: string;
  estimated_days?: number | null;
  [key: string]: unknown;
}

export interface RatesResponse {
  rates: Rate[];
  international: boolean;
  [key: string]: unknown;
}

export interface RatesParams {
  pickup_point_id: number;
  destination: {
    latitude?: number;
    longitude?: number;
    plus_code?: string;
    address?: string;
    city?: string;
    postal_code?: string;
    country_code: string;
  };
  package: { weight: number | string; dimensions?: string };
}

export interface DeliveryOption {
  option_type: OptionType;
  /** WARNING: without the Tassi commission. Never charge this amount. */
  cost: string;
  route: { id: number; [key: string]: unknown };
  [key: string]: unknown;
}

export interface CreateShipmentResponse {
  shipment: { id: number; tracking_number: string; status: string; [key: string]: unknown };
  delivery_options: DeliveryOption[];
  [key: string]: unknown;
}

export interface ShipmentItem {
  description: string;
  quantity: number;
  unit_value: number | string;
  hs_code?: string;
  [key: string]: unknown;
}

export interface ShipmentCustomer {
  firstname: string;
  lastname: string;
  email: string;
  phone_prefix?: string;
  phone_number: string;
  address: string;
  city?: string;
  postal_code?: string;
  country_code?: string;
  latitude?: number;
  longitude?: number;
  [key: string]: unknown;
}

export interface CreateShipmentParams {
  pickup_point_id?: number;
  customer_id?: number;
  customer?: ShipmentCustomer;
  package: {
    weight: number | string;
    currency?: string;
    description?: string;
    dimensions?: string;
    order_reference?: string;
    items: ShipmentItem[];
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export type TassiRecord = Record<string, unknown>;

export interface ShippingLabel {
  id: number;
  status: LabelStatus | (string & {});
  /** PDF link, no API key needed. Expires after 2 h: read it when showing it, never store it. */
  download_url?: string | null;
  [key: string]: unknown;
}

export interface WebhookEndpointParams {
  url: string;
  description?: string;
  /** Event types; every event (["*"]) by default. */
  enabled_events?: string[];
}

/** Last argument of the methods that create something. */
export interface IdempotentOptions {
  /** Same key, same result: Tassi replays the first answer instead of creating a duplicate. */
  idempotencyKey?: string;
}

export interface WebhookEndpoint {
  id: number;
  url: string;
  description: string | null;
  enabled_events: string[];
  status: WebhookEndpointStatus;
  disabled_reason: string | null;
  secret_hint: string;
}
