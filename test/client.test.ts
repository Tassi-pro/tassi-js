import { describe, expect, it } from "vitest";

import { TassiClient } from "../src/client";
import {
  TassiApiError,
  TassiConflictError,
  TassiInvalidParametersError,
  TassiNetworkError,
  TassiServerError,
  TassiUnprocessableEntityError,
} from "../src/errors";
import { header, json, makeClient } from "./helpers";

describe("client", () => {
  it("sends the key, the User-Agent and the JSON", async () => {
    const { client, calls } = makeClient([json(200, { rates: [], international: false })]);
    const params = { pickup_point_id: 109, destination: { country_code: "BJ" }, package: { weight: 1.2 } };

    await client.rates.get(params);

    expect(calls[0].url).toBe("https://sandbox-api.tassi.pro/rates");
    expect(calls[0].init.method).toBe("POST");
    expect(header(calls[0], "Authorization")).toBe("Bearer tassi_sec_mkp_test");
    expect(header(calls[0], "User-Agent")).toMatch(/^tassi-js\/\d+\.\d+\.\d+ Node\//);
    expect(header(calls[0], "Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0].init.body as string)).toEqual(params);
  });

  it("rejects a key that is not secret", () => {
    expect(() => new TassiClient({ apiKey: "tassi_pub_123" })).toThrow(TassiInvalidParametersError);
  });

  it("rejects a key pasted with a line break, without echoing it in the error", () => {
    const pasted = "tassi_sec_mkp_abc\ntassi_sec_mkp_def";

    expect(() => new TassiClient({ apiKey: pasted })).toThrow(/secret key/);
    expect(() => new TassiClient({ apiKey: pasted })).not.toThrow(/abc/);
  });

  it("uses the sandbox by default", async () => {
    const { client, calls } = makeClient([json(200, { wallet: {} })]);
    await client.wallet.get();

    expect(new URL(calls[0].url).host).toBe("sandbox-api.tassi.pro");
  });

  it("uses the production API", async () => {
    const { client, calls } = makeClient([json(200, { wallet: {} })], { environment: "production" });
    await client.wallet.get();

    expect(calls[0].url).toBe("https://api.tassi.pro/marketplace_module/wallet");
  });

  it("rejects an unknown environment", () => {
    expect(() => makeClient([], { environment: "live" as never })).toThrow(TassiInvalidParametersError);
  });

  it.each(["toString", "constructor", "__proto__"])("rejects the inherited property %s as environment", (name) => {
    expect(() => makeClient([], { environment: name as never })).toThrow(TassiInvalidParametersError);
  });

  it("rejects an empty idempotency key in request()", async () => {
    const { client, calls } = makeClient([]);

    await expect(client.request("POST", "things", { idempotencyKey: "" })).rejects.toBeInstanceOf(
      TassiInvalidParametersError,
    );
    expect(calls).toHaveLength(0);
  });

  it("rejects a negative maxRetries", () => {
    expect(() => makeClient([], { maxRetries: -1 })).toThrow(TassiInvalidParametersError);
  });

  it("calls an operation the library does not expose yet", async () => {
    const { client, calls } = makeClient([json(200, { countries: [] })]);

    await client.request("get", "countries", { query: { page: 2 } });

    expect(calls[0].init.method).toBe("GET");
    expect(calls[0].url).toBe("https://sandbox-api.tassi.pro/countries?page=2");
  });
});

describe("errors", () => {
  it("turns an API error into a TassiApiError", async () => {
    const { client } = makeClient([json(422, { message: "No route available (no_carrier_for_segments)", errors: {} })]);

    const error = (await client.wallet.get().catch((e: unknown) => e)) as TassiApiError;

    expect(error).toBeInstanceOf(TassiApiError);
    expect(error).toBeInstanceOf(TassiUnprocessableEntityError);
    expect(error.message).toBe("No route available (no_carrier_for_segments)");
  });

  it("reads a message given as a list", async () => {
    const { client } = makeClient([json(422, { message: ["Name must be filled in", "City must be filled in"] })]);

    const error = (await client.pickupPoints.create({}).catch((e: unknown) => e)) as TassiApiError;

    expect(error.messages).toEqual(["Name must be filled in", "City must be filled in"]);
    expect(error.message).toBe("Name must be filled in; City must be filled in");
  });

  it("handles a non-JSON error body", async () => {
    const { client } = makeClient([new Response("<html>Bad gateway</html>", { status: 502 })], { maxRetries: 0 });

    const error = (await client.wallet.get().catch((e: unknown) => e)) as TassiApiError;

    expect(error).toBeInstanceOf(TassiServerError);
    expect(error.message).toBe("HTTP error 502 returned by the Tassi API");
  });
});

describe("retries", () => {
  it("retries a read after a 5xx", async () => {
    const { client, calls, sleeps } = makeClient([json(503, {}), json(500, {}), json(200, { wallet: {} })]);

    await client.wallet.get();

    expect(calls).toHaveLength(3);
    expect(sleeps).toHaveLength(2);
  });

  it("gives up after maxRetries", async () => {
    const { client, calls } = makeClient([json(500, {}), json(500, {}), json(500, {})]);

    await expect(client.wallet.get()).rejects.toBeInstanceOf(TassiApiError);
    expect(calls).toHaveLength(3);
  });

  it("turns a network failure into a TassiNetworkError", async () => {
    const { client } = makeClient([new TypeError("fetch failed")], { maxRetries: 0 });

    await expect(client.wallet.get()).rejects.toBeInstanceOf(TassiNetworkError);
  });

  it("never retries a 4xx", async () => {
    const { client, calls } = makeClient([json(422, { message: "Insufficient funds" })]);

    await expect(client.shipments.confirm(614, { idempotencyKey: "order-1042-confirm" })).rejects.toBeInstanceOf(
      TassiApiError,
    );
    expect(calls).toHaveLength(1);
  });

  it("honors Retry-After", async () => {
    const { client, sleeps } = makeClient([json(429, {}, { "Retry-After": "3" }), json(200, { wallet: {} })]);

    await client.wallet.get();

    expect(sleeps).toEqual([3000]);
  });

  it("caps the Retry-After wait at 30 seconds", async () => {
    const { client, sleeps } = makeClient([json(429, {}, { "Retry-After": "3600" }), json(200, { wallet: {} })]);

    await client.wallet.get();

    expect(sleeps).toEqual([30_000]);
  });

  it("turns a timeout into a TassiNetworkError", async () => {
    const timeout = new DOMException("The operation was aborted due to timeout", "TimeoutError");
    const { client } = makeClient([timeout], { maxRetries: 0 });

    await expect(client.wallet.get()).rejects.toBeInstanceOf(TassiNetworkError);
  });

  it("retries when the body cannot be read, then gives up as a TassiNetworkError", async () => {
    const broken = () =>
      ({
        ok: true,
        status: 200,
        headers: new Headers(),
        text: () => Promise.reject(new TypeError("terminated")),
      }) as unknown as Response;
    const { client, calls } = makeClient([broken(), json(200, { wallet: {} })]);

    await client.wallet.get();
    expect(calls).toHaveLength(2);

    const failing = makeClient([broken()], { maxRetries: 0 });
    await expect(failing.client.wallet.get()).rejects.toBeInstanceOf(TassiNetworkError);
  });

  it("retries a 409 sent with an idempotency key", async () => {
    const { client, calls } = makeClient([json(409, { message: "In progress" }), json(200, { package: {} })]);

    await client.shipments.confirm(12, { idempotencyKey: "order-1-confirm" });

    expect(calls).toHaveLength(2);
  });

  it("never retries a plain 409 conflict", async () => {
    const { client, calls } = makeClient([json(409, { message: "Endpoint disabled", errors: {} })]);

    const error = (await client.webhookEndpoints.test(3).catch((e: unknown) => e)) as TassiApiError;

    expect(error).toBeInstanceOf(TassiConflictError);
    expect(error.isTemporary).toBe(false);
    expect(calls).toHaveLength(1);
  });

  it("treats a 404 on a replayed DELETE as already deleted", async () => {
    const { client, calls } = makeClient([new TypeError("fetch failed"), json(404, { message: "Not found" })]);

    await client.webhookEndpoints.delete(3);

    expect(calls).toHaveLength(2);
  });

  it("still fails on a first 404", async () => {
    const { client } = makeClient([json(404, { message: "Not found" })]);

    await expect(client.webhookEndpoints.delete(3)).rejects.toBeInstanceOf(TassiApiError);
  });
});
