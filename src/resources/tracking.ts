import { TassiInvalidParametersError } from "../errors";
import type { TassiRecord } from "../types";
import { Resource } from "./resource";

export class Tracking extends Resource {
  /** Public tracking: no API key is sent. */
  async get(trackingNumber: string): Promise<TassiRecord> {
    const trimmed = trackingNumber.trim();
    if (trimmed === "") throw new TassiInvalidParametersError(["The tracking number is empty."]);

    return this.transport.request("GET", `/tracking/${encodeURIComponent(trimmed)}`, { authenticated: false });
  }
}
