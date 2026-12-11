import { Amount } from "../amount";
import { WalletMovementType } from "../constants";
import { TassiInvalidParametersError } from "../errors";
import type { TassiRecord } from "../types";
import { Resource } from "./resource";

const AMOUNT_FIELDS = ["balance", "held_amount", "available_balance"];

export class Wallet extends Resource {
  /** The API sends these amounts as numbers: they come back as strings ("988.65"). */
  async get(): Promise<{ wallet: TassiRecord }> {
    const data = await this.transport.request<{ wallet?: TassiRecord }>("GET", "/marketplace_module/wallet");
    const wallet = { ...(data.wallet ?? {}) };
    for (const field of AMOUNT_FIELDS) {
      if (field in wallet) wallet[field] = Amount.normalize(wallet[field]);
    }

    return { ...data, wallet };
  }

  async history(
    options: { type?: WalletMovementType; page?: number; perPage?: number } = {},
  ): Promise<{ wallet_movements: TassiRecord[]; meta: TassiRecord }> {
    const movementTypes: readonly string[] = Object.values(WalletMovementType);
    if (options.type !== undefined && !movementTypes.includes(options.type)) {
      throw new TassiInvalidParametersError(['type must be "credit" or "debit".']);
    }

    return this.transport.request("GET", "/marketplace_module/wallet/history", {
      query: { type: options.type, page: options.page, per_page: options.perPage },
    });
  }
}
