# Tassi for Node.js

Official Node.js library for the [Tassi](https://tassi.pro) logistics API. Server-side only: it uses your secret key.

```bash
npm install tassi
```

Node 18.17 or later. No runtime dependency.

## Quick start

```ts
import { TassiClient, OptionType } from "tassi";

const tassi = new TassiClient({
  apiKey: process.env.TASSI_SECRET_KEY!, // tassi_sec_…
  environment: "sandbox", // or "production"
});

const { rates } = await tassi.getRates({
  pickup_point_id: 109,
  destination: { city: "Cotonou", country_code: "BJ", latitude: 6.3654, longitude: 2.4183 },
  package: { weight: 1.2 },
});

const created = await tassi.createShipment(params, { idempotencyKey: "order-1001-create" });
const option = created.delivery_options.find((o) => o.option_type === OptionType.STANDARD);
await tassi.confirmShipment(option!.route.id, "order-1001-confirm");
```

Charge your customer the rate's `total_price`, never the shipment option's `cost` (it excludes the Tassi commission).

## Errors

Every error extends `TassiError`:

| Error | When |
| --- | --- |
| `TassiValidationError` | Parameters rejected before the call. `problems` lists them all. |
| `TassiApiError` | The API answered with an error. See `status`, `kind` and `isTemporary`. |
| `TassiNetworkError` | No answer after the retries. Retry later with the same idempotency key. |

Reads and writes sent with an idempotency key are retried on network errors, 429 and 5xx.

## Webhooks

```ts
import { constructTassiEvent } from "tassi";

const event = constructTassiEvent(rawBody, request.headers.get("Tassi-Signature"), process.env.TASSI_WEBHOOK_SECRET!);
```

Pass the raw body, before any JSON parsing. A bad or old signature throws `TassiSignatureError`.

## Documentation

API reference and guides: [docs.tassi.pro](https://docs.tassi.pro).

## License

MIT
