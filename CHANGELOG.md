# Changelog

## Unreleased

### Added

- `PackageStatus`: `on_hold`, `customs_hold` and `returning`.

## 0.2.0 - 2026-12-11

### Breaking

- The `kind` property and the `TassiErrorKind` type are removed from the error classes. Use `instanceof` (`TassiNotFoundError`, `TassiServerError`…).
- Stricter validation, with the same messages as tassi-php: a missing customer is now "The customer is required." (was "The recipient is required."), and the other messages say "package" instead of "parcel" and no longer start with "the" (for example "Item 1: description is required."). An item that is not an object is rejected.
- A missing or empty webhook secret throws `TassiInvalidParametersError` instead of `TassiSignatureVerificationError`.
- An empty idempotency key is rejected with `TassiInvalidParametersError` instead of being sent.
- `wallet.history()` rejects a `type` other than `credit` or `debit`.
- `isSecretApiKey` is no longer exported.

### Fixed

- A timeout or reset while reading the response body is now a `TassiNetworkError` and follows the retry rules.
- `environment` no longer accepts inherited property names such as `"toString"`.
- `weight` and `unit_value` accept numeric strings such as `"12.50"`.

### Added

- `TassiApiError.model`.
- `Webhook.DEFAULT_TOLERANCE` (300 seconds).

## 0.1.0

First release.

- `TassiClient` with `environment: "sandbox" | "production"`.
- Resources: `rates`, `shipments`, `labels`, `tracking`, `pickupPoints`, `webhookEndpoints`, `wallet`.
- Timeouts, retries with backoff and `Retry-After`; writes are retried only with an idempotency key.
- One error class per API status.
- `Webhook.constructEvent()` verifies the `Tassi-Signature` header.
