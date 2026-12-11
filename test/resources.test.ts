import { describe, expect, it } from "vitest";

import { TassiInvalidParametersError } from "../src/errors";
import { Rates } from "../src/resources/rates";
import { Shipments } from "../src/resources/shipments";
import { body, header, json, makeClient } from "./helpers";

const SHIPMENT = {
  pickup_point_id: 109,
  customer: {
    firstname: "Awa",
    lastname: "Diallo",
    email: "awa@example.com",
    phone_prefix: "+229",
    phone_number: "97000000",
    address: "Carrefour Banikanni",
    city: "Parakou",
    country_code: "BJ",
  },
  package: { weight: 1.2, currency: "EUR", items: [{ description: "Fabric", quantity: 2, unit_value: 15 }] },
};

const problems = async (call: () => Promise<unknown>) => {
  const error = await call().catch((e: unknown) => e);
  expect(error).toBeInstanceOf(TassiInvalidParametersError);

  return (error as TassiInvalidParametersError).problems;
};

describe("shipments", () => {
  it("keeps the same Idempotency-Key on every attempt", async () => {
    const { client, calls } = makeClient([
      new TypeError("fetch failed"),
      json(503, {}),
      json(201, { shipment: { id: 1 }, delivery_options: [] }),
    ]);

    await client.shipments.create(SHIPMENT);

    const keys = calls.map((c) => header(c, "Idempotency-Key"));
    expect(keys).toHaveLength(3);
    expect(keys[0]).toBeTruthy();
    expect(new Set(keys).size).toBe(1);
  });

  it("sends the given idempotency key", async () => {
    const { client, calls } = makeClient([json(201, { shipment: { id: 1 }, delivery_options: [] })]);

    await client.shipments.create(SHIPMENT, { idempotencyKey: "order-1001-create" });

    expect(header(calls[0], "Idempotency-Key")).toBe("order-1001-create");
  });

  it("requires at least one item, without a network call", async () => {
    const { client, calls } = makeClient([]);

    const list = await problems(() =>
      client.shipments.create({ ...SHIPMENT, package: { ...SHIPMENT.package, items: [] } }),
    );

    expect(list).toContain("The package must contain at least one item.");
    expect(calls).toHaveLength(0);
  });

  it("requires the address, even with coordinates", async () => {
    const { client } = makeClient([]);
    const customer = { ...SHIPMENT.customer, address: "", latitude: 9.35, longitude: 2.63 };

    const list = await problems(() => client.shipments.create({ ...SHIPMENT, customer }));

    expect(list).toContain("Customer: address is required, even with GPS coordinates.");
  });

  it("requires an HS code for international shipments", async () => {
    const { client } = makeClient([]);

    const list = await problems(() => client.shipments.create(SHIPMENT, { international: true }));

    expect(list).toEqual(["Item 1: HS code is required for an international shipment."]);
  });

  it("rejects a currency other than the euro", async () => {
    const { client } = makeClient([]);

    const list = await problems(() =>
      client.shipments.create({ ...SHIPMENT, package: { ...SHIPMENT.package, currency: "XOF" } }),
    );

    expect(list).toEqual(["Only the euro (EUR) is accepted."]);
  });

  it("rejects an empty idempotency key on every write, without a network call", async () => {
    const { client, calls } = makeClient([]);
    const idempotencyKey = "";
    const writes = [
      () => client.shipments.create(SHIPMENT, { idempotencyKey }),
      () => client.shipments.confirm(12, { idempotencyKey }),
      () => client.shipments.cancel(12, { idempotencyKey }),
      () => client.pickupPoints.create({ name: "Store" }, { idempotencyKey }),
      () => client.webhookEndpoints.create({ url: "https://shop.example/hook" }, { idempotencyKey }),
      () => client.webhookEndpoints.rollSecret(3, { idempotencyKey }),
    ];

    for (const write of writes) await expect(write()).rejects.toBeInstanceOf(TassiInvalidParametersError);
    expect(calls).toHaveLength(0);
  });

  it("accepts numeric strings for the weight and the unit value", async () => {
    const { client, calls } = makeClient([json(201, { shipment: { id: 1 }, delivery_options: [] })]);
    const parcel = { weight: "1.20", items: [{ description: "Fabric", quantity: 1, unit_value: "12.50" }] };

    await client.shipments.create({ ...SHIPMENT, package: parcel });

    expect(calls).toHaveLength(1);
  });

  it("rejects a non-numeric weight and unit value, with the PHP wording", async () => {
    const { client } = makeClient([]);
    const parcel = { weight: "heavy", items: [{ description: "Fabric", quantity: 1, unit_value: "abc" }] };

    const list = await problems(() => client.shipments.create({ ...SHIPMENT, package: parcel }));

    expect(list).toEqual(["The package weight must be greater than 0 kg.", "Item 1: unit value is required."]);
  });

  it("uses the PHP wording for a missing customer, package and item fields", async () => {
    const { client } = makeClient([]);

    expect(await problems(() => client.shipments.create({ pickup_point_id: 1 } as never))).toEqual([
      "The customer is required.",
      "The package is required.",
    ]);

    const parcel = { weight: 1, items: [{ description: " ", quantity: 0, unit_value: 1 }, "x" as never] };
    expect(await problems(() => client.shipments.create({ ...SHIPMENT, package: parcel }))).toEqual([
      "Item 1: description is required.",
      "Item 1: quantity must be an integer of at least 1.",
      "Item 2: invalid format.",
    ]);
  });

  it("confirms the chosen route", async () => {
    const { client, calls } = makeClient([json(200, { package: {} })]);

    await client.shipments.confirm(611, { idempotencyKey: "order-1001-confirm" });

    expect(calls[0].url).toBe("https://sandbox-api.tassi.pro/shipments/confirm");
    expect(body(calls[0])).toEqual({ route_id: 611 });
  });

  it("cancels without a body when no reason is given", async () => {
    const { client, calls } = makeClient([json(200, { message: "ok" })]);

    await client.shipments.cancel(329);

    expect(calls[0].url).toBe("https://sandbox-api.tassi.pro/shipments/329/cancel");
    expect(calls[0].init.body).toBeUndefined();
  });

  it("cancels with a reason", async () => {
    const { client, calls } = makeClient([json(200, { message: "ok" })]);

    await client.shipments.cancel(329, { reason: "Order cancelled" });

    expect(body(calls[0])).toEqual({ reason: "Order cancelled" });
  });

  it("searches with snake_case query parameters", async () => {
    const { client, calls } = makeClient([json(200, { data: [], pagination: {} })]);

    await client.shipments.search({ query: "TRK", page: 2, perPage: 50 });

    expect(calls[0].url).toBe("https://sandbox-api.tassi.pro/shipments/search?q=TRK&page=2&per_page=50");
  });

  it("rejects an invalid ID without a network call", async () => {
    const { client, calls } = makeClient([]);

    await expect(client.shipments.get(0)).rejects.toBeInstanceOf(TassiInvalidParametersError);
    expect(calls).toHaveLength(0);
  });

  it("the price to charge is total_price, not cost", () => {
    const rates = {
      rates: [{ option_type: "economy" as const, total_price: "11.35", carrier_cost: "11.13" }],
      international: false,
    };
    const created = {
      shipment: { id: 1, tracking_number: "TRK", status: "created" },
      delivery_options: [{ option_type: "economy" as const, cost: "11.13", route: { id: 611 } }],
    };

    expect(Rates.find(rates, "economy")?.total_price).toBe("11.35");
    expect(Shipments.findOption(created, "economy")?.route.id).toBe(611);
    expect(Shipments.findOption(created, "express")).toBeUndefined();
  });
});

describe("rates", () => {
  const rates = { pickup_point_id: 109, destination: { country_code: "BJ" }, package: { weight: "1.2" } };

  it("accepts a numeric string weight", async () => {
    const { client, calls } = makeClient([json(200, { rates: [], international: false })]);

    await client.rates.get(rates);

    expect(calls).toHaveLength(1);
  });

  it("uses the PHP wording", async () => {
    const { client } = makeClient([]);

    const list = await problems(() => client.rates.get({ package: { weight: 0 } } as never));

    expect(list).toEqual([
      "The pickup point is required.",
      "The destination country is required.",
      "The package weight must be greater than 0 kg.",
    ]);
  });
});

describe("labels", () => {
  it("returns the latest printable label", async () => {
    const { client } = makeClient([
      json(200, {
        shipping_labels: [
          { id: 3, status: "failed" },
          { id: 2, status: "generated", download_url: "https://x/2.pdf" },
        ],
      }),
    ]);

    expect((await client.labels.latest(22))?.id).toBe(2);
  });

  it("returns null when no label is printable", async () => {
    const { client } = makeClient([json(200, { shipping_labels: [{ id: 3, status: "expired" }] })]);

    expect(await client.labels.latest(22)).toBeNull();
  });
});

describe("tracking", () => {
  it("is public: no key is sent", async () => {
    const { client, calls } = makeClient([json(200, { shipment: {} })]);

    await client.tracking.get("TRK_D28A6BEF46281A67");

    expect(header(calls[0], "Authorization")).toBeUndefined();
    expect(calls[0].url).toBe("https://sandbox-api.tassi.pro/tracking/TRK_D28A6BEF46281A67");
  });

  it("rejects an empty tracking number", async () => {
    const { client } = makeClient([]);

    await expect(client.tracking.get("  ")).rejects.toBeInstanceOf(TassiInvalidParametersError);
  });
});

describe("pickup points", () => {
  it("lists only the serviceable points", async () => {
    const { client, calls } = makeClient([json(200, { pickup_points: [] })]);

    await client.pickupPoints.list({ serviceableOnly: true });

    expect(calls[0].url).toBe("https://sandbox-api.tassi.pro/marketplace_module/pickup_points?serviceable=1");
  });

  it("wraps the fields in pickup_point", async () => {
    const { client, calls } = makeClient([json(201, { pickup_point: { id: 1 } })]);

    await client.pickupPoints.create({ name: "Store", city: "Cotonou" });

    expect(body(calls[0])).toEqual({ pickup_point: { name: "Store", city: "Cotonou" } });
    expect(header(calls[0], "Idempotency-Key")).toBeTruthy();
  });
});

describe("webhook endpoints", () => {
  it("subscribes to every event by default", async () => {
    const { client, calls } = makeClient([json(201, { webhook_endpoint: { id: 1, secret: "whsec_x" } })]);

    await client.webhookEndpoints.create({ url: "https://shop.example/webhooks/tassi" });

    expect(body(calls[0])).toEqual({ enabled_events: ["*"], url: "https://shop.example/webhooks/tassi" });
  });

  it("re-enables an endpoint", async () => {
    const { client, calls } = makeClient([json(200, { webhook_endpoint: { id: 4 } })]);

    await client.webhookEndpoints.enable(4);

    expect(calls[0].init.method).toBe("PATCH");
    expect(body(calls[0])).toEqual({ status: "enabled" });
  });
});

describe("wallet", () => {
  it("converts wallet amounts to strings", async () => {
    // Raw body, exactly as the sandbox returned it.
    const raw = '{"wallet":{"balance":1000.0,"held_amount":11.35,"available_balance":988.65,"currency":"EUR"}}';
    const { client, calls } = makeClient([new Response(raw, { status: 200 })]);

    const { wallet } = await client.wallet.get();

    expect(wallet).toMatchObject({ balance: "1000.00", held_amount: "11.35", available_balance: "988.65" });
    expect(calls[0].url).toBe("https://sandbox-api.tassi.pro/marketplace_module/wallet");
  });

  it("filters the history by movement type", async () => {
    const { client, calls } = makeClient([json(200, { wallet_movements: [], meta: {} })]);

    await client.wallet.history({ type: "debit", perPage: 20 });

    expect(calls[0].url).toBe("https://sandbox-api.tassi.pro/marketplace_module/wallet/history?type=debit&per_page=20");
  });

  it("rejects an unknown movement type without a network call", async () => {
    const { client, calls } = makeClient([]);

    await expect(client.wallet.history({ type: "refund" as never })).rejects.toBeInstanceOf(
      TassiInvalidParametersError,
    );
    expect(calls).toHaveLength(0);
  });
});
