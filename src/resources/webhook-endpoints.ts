import { ALL_EVENTS, WebhookEndpointStatus } from "../constants";
import { IdempotencyKey } from "../idempotency-key";
import type { IdempotentOptions, TassiRecord, WebhookEndpoint, WebhookEndpointParams } from "../types";
import { assertPositiveId } from "../validation";
import { Resource } from "./resource";

const PATH = "/webhook_endpoints";

export class WebhookEndpoints extends Resource {
  async list(): Promise<{ webhook_endpoints: WebhookEndpoint[] }> {
    return this.transport.request("GET", PATH);
  }

  /** Subscribes to every event unless enabled_events is given. Only this response holds the full secret. */
  async create(
    params: WebhookEndpointParams,
    options: IdempotentOptions = {},
  ): Promise<{ webhook_endpoint: WebhookEndpoint & { secret: string } }> {
    return this.transport.request("POST", PATH, {
      body: { enabled_events: ALL_EVENTS, ...params },
      idempotencyKey: options.idempotencyKey ?? IdempotencyKey.random(),
    });
  }

  async get(id: number): Promise<{ webhook_endpoint: WebhookEndpoint }> {
    return this.transport.request("GET", `${PATH}/${assertPositiveId(id)}`);
  }

  /** Changes the URL, the events or the description. */
  async update(
    id: number,
    changes: Partial<WebhookEndpointParams> & { status?: WebhookEndpointStatus },
  ): Promise<{ webhook_endpoint: WebhookEndpoint }> {
    return this.transport.request("PATCH", `${PATH}/${assertPositiveId(id)}`, { body: changes, retryable: true });
  }

  /** Re-enables an endpoint disabled after 3 days of failures. */
  async enable(id: number): Promise<{ webhook_endpoint: WebhookEndpoint }> {
    return this.update(id, { status: WebhookEndpointStatus.ENABLED });
  }

  async delete(id: number): Promise<void> {
    await this.transport.request("DELETE", `${PATH}/${assertPositiveId(id)}`, { retryable: true });
  }

  /** New secret, active at once: verify with both the old and the new one during the switch. */
  async rollSecret(
    id: number,
    options: IdempotentOptions = {},
  ): Promise<{ webhook_endpoint: WebhookEndpoint & { secret: string } }> {
    return this.transport.request("POST", `${PATH}/${assertPositiveId(id)}/roll_secret`, {
      idempotencyKey: options.idempotencyKey ?? IdempotencyKey.random(),
    });
  }

  /** Sends a signed "ping" event and returns your server's answer. */
  async test(id: number): Promise<{ webhook_delivery: TassiRecord }> {
    return this.transport.request("POST", `${PATH}/${assertPositiveId(id)}/test`, { retryable: false });
  }
}
