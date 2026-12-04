import type { OptionType } from "../constants";
import type { Rate, RatesParams, RatesResponse } from "../types";
import { validateRatesParams } from "../validation";
import { Resource } from "./resource";

export class Rates extends Resource {
  /** The total_price of each option is the amount to charge: it is held on the wallet at confirmation. */
  async get(params: RatesParams): Promise<RatesResponse> {
    validateRatesParams(params);

    // Creates nothing: safe to retry without an idempotency key.
    return this.transport.request("POST", "/rates", { body: params, retryable: true });
  }

  /** The rate of one option type in a get() response. */
  static find(response: RatesResponse, optionType: OptionType): Rate | undefined {
    return response.rates?.find((rate) => rate.option_type === optionType);
  }
}
