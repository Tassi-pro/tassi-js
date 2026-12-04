import { PRINTABLE_LABEL_STATUSES } from "../constants";
import type { ShippingLabel } from "../types";
import { assertPositiveId } from "../validation";
import { Resource } from "./resource";

export class Labels extends Resource {
  /** Most recent first. */
  async list(packageId: number): Promise<{ shipping_labels: ShippingLabel[] }> {
    return this.transport.request("GET", `/packages/${assertPositiveId(packageId)}/shipping_labels`);
  }

  async get(packageId: number, labelId: number): Promise<{ shipping_label: ShippingLabel }> {
    return this.transport.request(
      "GET",
      `/packages/${assertPositiveId(packageId)}/shipping_labels/${assertPositiveId(labelId)}`,
    );
  }

  /** Most recent printable label, or null. Its download_url expires after 2 h: never store it. */
  async latest(packageId: number): Promise<ShippingLabel | null> {
    const { shipping_labels: labels } = await this.list(packageId);
    const printable: readonly string[] = PRINTABLE_LABEL_STATUSES;

    return labels?.find((label) => printable.includes(label.status)) ?? null;
  }
}
