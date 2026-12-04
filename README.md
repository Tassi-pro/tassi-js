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

const { rates } = await tassi.rates.get({
  pickup_point_id: 109,
  destination: { city: "Cotonou", country_code: "BJ", latitude: 6.3654, longitude: 2.4183 },
  package: { weight: 1.2 },
});

const created = await tassi.shipments.create(params, { idempotencyKey: IdempotencyKey.forOrder("1001", "create") });
const option = Shipments.findOption(created, OptionType.STANDARD);
await tassi.shipments.confirm(option!.route.id, { idempotencyKey: IdempotencyKey.forOrder("1001", "confirm") });
```

Charge your customer the rate's `total_price`, never the delivery option's `cost` (it excludes the Tassi commission).

Resources: `rates`, `shipments`, `labels`, `tracking`, `pickupPoints`, `webhookEndpoints`, `wallet`. For an endpoint not covered yet: `tassi.request(method, path, options)`.

## Errors

Every error extends `TassiError`:

| Error                         | When                                                                                                                                                 |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TassiInvalidParametersError` | Rejected before the call. `problems` lists every problem.                                                                                            |
| `TassiApiError`               | The API answered with an error: `TassiNotFoundError`, `TassiUnprocessableEntityError`, `TassiConflictError`… See `status`, `kind` and `isTemporary`. |
| `TassiNetworkError`           | No answer after the retries. Retry later with the same idempotency key.                                                                              |

Reads and writes sent with an idempotency key are retried on network errors, 429 and 5xx.

## Webhooks

```ts
import { Webhook } from "@tassi/node";

const event = Webhook.constructEvent(
  rawBody,
  request.headers.get("Tassi-Signature"),
  process.env.TASSI_WEBHOOK_SECRET!,
);
```

Pass the raw body, before any JSON parsing. A bad or old signature throws `TassiSignatureVerificationError`.

## Documentation

API reference and guides: [docs.tassi.pro](https://docs.tassi.pro).

## License

MIT
