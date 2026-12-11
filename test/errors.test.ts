import { describe, expect, it } from "vitest";

import {
  TassiApiError,
  TassiConflictError,
  TassiIdempotencyError,
  TassiNotFoundError,
  TassiServerError,
  TassiUnprocessableEntityError,
} from "../src/errors";

describe("errors", () => {
  it("reads a simple message", () => {
    const e = TassiApiError.fromResponse(404, '{"message":"Shipment not found","errors":{}}');

    expect(e).toBeInstanceOf(TassiNotFoundError);
    expect(e.messages).toEqual(["Shipment not found"]);
    expect(e.message).toBe("Shipment not found");
  });

  it("reads a list of messages", () => {
    const e = TassiApiError.fromResponse(422, '{"message":["Name missing",null,42,["nested"]]}');

    expect(e).toBeInstanceOf(TassiUnprocessableEntityError);
    expect(e.messages).toEqual(["Name missing", "42"]);
    expect(e.message).toBe("Name missing; 42");
  });

  it("adds the error details, which carry the real reason", () => {
    // Real sandbox answer for an international parcel without HS code.
    const e = TassiApiError.fromResponse(
      400,
      JSON.stringify({
        message: "Package invalid",
        errors: {
          base: ["every item must carry an HS code for international shipments"],
          weight: ["must be positive"],
        },
        model: "Package",
      }),
    );

    expect(e.message).toBe(
      "Package invalid: every item must carry an HS code for international shipments; weight: must be positive",
    );
  });

  it("exposes the model named by the API", () => {
    expect(TassiApiError.fromResponse(400, '{"message":"Package invalid","model":"Package"}').model).toBe("Package");
    expect(TassiApiError.fromResponse(400, '{"message":"Nope"}').model).toBeNull();
    expect(TassiApiError.fromResponse(502, "<html></html>").model).toBeNull();
  });

  it("handles a body that is not JSON", () => {
    const e = TassiApiError.fromResponse(502, "<html>Bad gateway</html>");

    expect(e).toBeInstanceOf(TassiServerError);
    expect(e.message).toBe("HTTP error 502 returned by the Tassi API");
    expect(e.responseBody).toBe("<html>Bad gateway</html>");
  });

  it.each([
    [404, false, TassiNotFoundError],
    [422, false, TassiUnprocessableEntityError],
    [409, false, TassiConflictError],
    [409, true, TassiIdempotencyError],
    [503, false, TassiServerError],
  ])("maps %i (key: %s) to its class", (status, withKey, ErrorClass) => {
    const e = TassiApiError.fromResponse(status, "{}", withKey);

    expect(e).toBeInstanceOf(ErrorClass);
    expect(e).toBeInstanceOf(TassiApiError);
    expect(e.name).toBe(ErrorClass.name);
  });

  it("an idempotency error is a temporary conflict", () => {
    const e = TassiApiError.fromResponse(409, "{}", true);

    expect(e).toBeInstanceOf(TassiConflictError);
    expect(e.isTemporary).toBe(true);
    expect(TassiApiError.fromResponse(409, "{}").isTemporary).toBe(false);
  });
});
