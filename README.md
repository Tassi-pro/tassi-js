# Tassi for Node.js

Official Node.js library for the [Tassi](https://tassi.pro) logistics API. Server-side only: it uses your secret key.

```bash
npm install @tassi/node
```

Node 18.17 or later. No runtime dependency.

## Quick start

```ts
import { TassiClient, IdempotencyKey, OptionType, Shipments } from "@tassi/node";

const tassi = new TassiClient({
  apiKey: process.env.TASSI_SECRET_KEY!, // tassi_sec_…
  environment: "sandbox", // or "production"
});

// `params` is an object with the API's snake_case fields (pickup_point_id, customer, package…).
const created = await tassi.shipments.create(params, { idempotencyKey: IdempotencyKey.forOrder("1001", "create") });
const option = Shipments.findOption(created, OptionType.STANDARD);
await tassi.shipments.confirm(option!.route.id, { idempotencyKey: IdempotencyKey.forOrder("1001", "confirm") });
```

Resources: `rates`, `shipments`, `labels`, `tracking`, `pickupPoints`, `webhookEndpoints`, `wallet`. For an endpoint not covered yet: `tassi.request(method, path, options)`.

Charge your customer the rate's `total_price` (from `tassi.rates.get()`), never the delivery option's `cost`: it excludes the Tassi commission.

Amounts are decimal strings (`"11.35"`). Compare them with `Amount.toCents` or `Amount.equals`, never with floats.

## Idempotency

`shipments.create`, `confirm`, `cancel`, `webhookEndpoints.create`, `rollSecret` and `pickupPoints.create` always send an idempotency key: random unless you pass `{ idempotencyKey }`, for example `IdempotencyKey.forOrder("1001", "create")`.
The same key returns the first result instead of a duplicate, so these calls are safe to retry.

## Timeout and retries

Requests time out after 10 s and are retried twice on network errors, 429 and 5xx, honoring `Retry-After`. Writes are retried only with an idempotency key. Change both when creating the client:

```ts
new TassiClient({ apiKey, timeoutMs: 30_000, maxRetries: 4 });
```

## Errors

Every error extends `TassiError`:

- `TassiInvalidParametersError`: rejected before the call. `problems` lists every problem.
- `TassiApiError`: the API answered with an error. Use `instanceof` on `TassiNotFoundError`, `TassiUnprocessableEntityError`, `TassiConflictError`…; see also `status`, `model` and `isTemporary`.
- `TassiNetworkError`: no answer after the retries. Retry later with the same idempotency key.

## Webhooks

```ts
import { Webhook } from "@tassi/node";

const event = Webhook.constructEvent(
  rawBody,
  request.headers.get("Tassi-Signature"),
  process.env.TASSI_WEBHOOK_SECRET!,
);
```

Pass the raw body, before any JSON parsing. A bad or old signature throws `TassiSignatureVerificationError`; a missing secret throws `TassiInvalidParametersError`.
During a secret rotation, pass both: `[oldSecret, newSecret]`.

## Documentation

API reference and guides: [docs.tassi.pro](https://docs.tassi.pro).

## License

MIT
