/**
 * Checks done before calling the API, so you get every problem at once
 * and in plain words, instead of one cryptic 400 or 422 at a time.
 */
import { TassiInvalidParametersError } from "./errors";
import type { CreateShipmentParams, RatesParams, ShipmentCustomer, ShipmentItem } from "./types";

import { Currency } from "./constants";

const ACCEPTED_CURRENCY = Currency.EUR;
const WEIGHT_PROBLEM = "The package weight must be greater than 0 kg.";
const PICKUP_POINT_PROBLEM = "The pickup point is required.";

const REQUIRED_CUSTOMER_FIELDS: Array<[keyof ShipmentCustomer, string]> = [
  ["firstname", "first name"],
  ["lastname", "last name"],
  ["email", "email"],
  ["phone_number", "phone number"],
  ["address", "address"],
];

export function validateRatesParams(params: RatesParams): void {
  const problems: string[] = [];
  if (!params.pickup_point_id) problems.push(PICKUP_POINT_PROBLEM);
  if (!params.destination?.country_code) problems.push("The destination country is required.");
  if (!isPositiveNumber(params.package?.weight)) problems.push(WEIGHT_PROBLEM);

  throwIfAny(problems);
}

export function validateShipmentParams(params: CreateShipmentParams, international: boolean): void {
  throwIfAny([...pickupPointProblems(params), ...customerProblems(params), ...packageProblems(params, international)]);
}

export function assertPositiveId(id: number): number {
  if (!Number.isInteger(id) || id <= 0) throw new TassiInvalidParametersError(["An ID must be a positive integer."]);

  return id;
}

function pickupPointProblems(params: CreateShipmentParams): string[] {
  return params.pickup_point_id === undefined && params.pickup_point === undefined ? [PICKUP_POINT_PROBLEM] : [];
}

function customerProblems(params: CreateShipmentParams): string[] {
  // An existing Tassi customer replaces the inline customer details.
  if (params.customer_id !== undefined) return [];

  const customer = params.customer;
  if (!customer) return ["The customer is required."];

  return REQUIRED_CUSTOMER_FIELDS.filter(([field]) => isBlank(customer[field])).map(([field, label]) => {
    const suffix = field === "address" ? ", even with GPS coordinates" : "";

    return `Customer: ${label} is required${suffix}.`;
  });
}

function packageProblems(params: CreateShipmentParams, international: boolean): string[] {
  const parcel = params.package;
  if (!parcel) return ["The package is required."];

  const problems: string[] = [];
  if (!isPositiveNumber(parcel.weight)) problems.push(WEIGHT_PROBLEM);
  if (parcel.currency !== undefined && parcel.currency.toUpperCase() !== ACCEPTED_CURRENCY) {
    problems.push("Only the euro (EUR) is accepted.");
  }

  if (!Array.isArray(parcel.items) || parcel.items.length === 0) {
    problems.push("The package must contain at least one item.");
  } else {
    parcel.items.forEach((item, index) => problems.push(...itemProblems(item, index + 1, international)));
  }

  return problems;
}

function itemProblems(item: ShipmentItem, position: number, international: boolean): string[] {
  if (typeof item !== "object" || item === null || Array.isArray(item)) return [`Item ${position}: invalid format.`];

  const problems: string[] = [];
  if (isBlank(item.description)) problems.push(`Item ${position}: description is required.`);
  if (!Number.isInteger(item.quantity) || item.quantity < 1) {
    problems.push(`Item ${position}: quantity must be an integer of at least 1.`);
  }
  if (!isNumeric(item.unit_value) || Number(item.unit_value) < 0) {
    problems.push(`Item ${position}: unit value is required.`);
  }
  // Customs need the HS code of every item crossing a border.
  if (international && isBlank(item.hs_code)) {
    problems.push(`Item ${position}: HS code is required for an international shipment.`);
  }

  return problems;
}

/** A number, or a numeric string such as "12.50". */
function isNumeric(value: unknown): boolean {
  if (typeof value === "number") return Number.isFinite(value);

  return typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value));
}

function isPositiveNumber(value: unknown): boolean {
  return isNumeric(value) && Number(value) > 0;
}

function isBlank(value: unknown): boolean {
  return value === null || value === undefined || String(value).trim() === "";
}

function throwIfAny(problems: string[]): void {
  if (problems.length > 0) throw new TassiInvalidParametersError(problems);
}
