import { describe, expect, it } from "vitest";

import { Amount } from "../src/amount";
import { TassiInvalidParametersError } from "../src/errors";
import { IdempotencyKey } from "../src/idempotency-key";

describe("Amount", () => {
  it("converts without floating-point errors", () => {
    expect(Amount.toCents("11.35")).toBe(1135);
    expect(Amount.fromCents(1135)).toBe("11.35");
    expect(Amount.normalize(988.65)).toBe("988.65");
    expect(Amount.normalize(1000)).toBe("1000.00");
    expect(Amount.normalize(null)).toBeNull();
  });

  it("compares amounts", () => {
    expect(Amount.equals("11.3", "11.30")).toBe(true);
    expect(Amount.equals("11.3", "11.31")).toBe(false);
  });

  it("rejects more than two decimals", () => {
    expect(() => Amount.toCents("1.005")).toThrow(/2 decimals/);
  });
});

describe("IdempotencyKey", () => {
  it("derives stable keys for an order", () => {
    expect(IdempotencyKey.forOrder("1042", "confirm")).toBe("order-1042-confirm");
    expect(IdempotencyKey.forOrder("#1042", "create", 2)).toBe("order-1042-create-2");
  });

  it("generates a random key", () => {
    expect(IdempotencyKey.random()).not.toBe(IdempotencyKey.random());
  });

  it("rejects a key too long for the API", () => {
    expect(() => IdempotencyKey.check("x".repeat(256))).toThrow(TassiInvalidParametersError);
  });
});
