# Changelog

## 0.1.0

First release.

- `TassiClient` with `environment: "sandbox" | "production"`.
- Resources: `rates`, `shipments`, `labels`, `tracking`, `pickupPoints`, `webhookEndpoints`, `wallet`.
- Timeouts, retries with backoff and `Retry-After`; writes are retried only with an idempotency key.
- One error class per API status, named like the PHP library.
- `Webhook.constructEvent()` verifies the `Tassi-Signature` header.
