/** API values, as constants. */

export const Environment = { SANDBOX: "sandbox", PRODUCTION: "production" } as const;
export type Environment = (typeof Environment)[keyof typeof Environment];

/** The only currency Tassi accepts. */
export const Currency = { EUR: "EUR" } as const;

export const OptionType = { EXPRESS: "express", STANDARD: "standard", ECONOMY: "economy" } as const;
export type OptionType = (typeof OptionType)[keyof typeof OptionType];

export const PackageStatus = {
  CREATED: "created",
  PENDING_CARRIER_CONFIRMATION: "pending_carrier_confirmation",
  CONFIRMED: "confirmed",
  LABEL_PRINTED: "label_printed",
  AWAITING_PICKUP: "awaiting_pickup",
  PICKED_UP: "picked_up",
  IN_TRANSIT: "in_transit",
  OUT_FOR_DELIVERY: "out_for_delivery",
  DELIVERY_ATTEMPTED: "delivery_attempted",
  /** Kept after the last failed attempt, before going back to the sender. */
  ON_HOLD: "on_hold",
  /** Stopped at customs, waiting for an action. */
  CUSTOMS_HOLD: "customs_hold",
  /** On its way back to the sender. */
  RETURNING: "returning",
  DELIVERED: "delivered",
  CONFIRM_DELIVERED: "confirm_delivered",
  EXCEPTION: "exception",
  CANCELLED: "cancelled",
  ROUTE_REJECTED: "route_rejected",
  RETURNED: "returned",
} as const;
export type PackageStatus = (typeof PackageStatus)[keyof typeof PackageStatus];

/** Statuses after which a package no longer changes. */
export const FINAL_PACKAGE_STATUSES: readonly PackageStatus[] = [
  PackageStatus.DELIVERED,
  PackageStatus.CONFIRM_DELIVERED,
  PackageStatus.CANCELLED,
  PackageStatus.ROUTE_REJECTED,
  PackageStatus.RETURNED,
];

export const LabelStatus = {
  GENERATED: "generated",
  PRINTED: "printed",
  FAILED: "failed",
  EXPIRED: "expired",
} as const;
export type LabelStatus = (typeof LabelStatus)[keyof typeof LabelStatus];

/** Statuses of a label that can be printed. */
export const PRINTABLE_LABEL_STATUSES: readonly LabelStatus[] = [LabelStatus.GENERATED, LabelStatus.PRINTED];

export const WalletMovementType = { CREDIT: "credit", DEBIT: "debit" } as const;
export type WalletMovementType = (typeof WalletMovementType)[keyof typeof WalletMovementType];

export const WebhookEndpointStatus = { ENABLED: "enabled", DISABLED: "disabled" } as const;
export type WebhookEndpointStatus = (typeof WebhookEndpointStatus)[keyof typeof WebhookEndpointStatus];

/** Subscribes a webhook endpoint to every event type. */
export const ALL_EVENTS = ["*"];
