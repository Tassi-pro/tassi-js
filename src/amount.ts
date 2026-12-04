/**
 * Amounts as decimal strings ("11.35"), never as floats.
 * The API returns most amounts as strings; the wallet balances it returns as numbers
 * are converted by the library with normalize().
 */
const CENTS_PER_UNIT = 100;
const MAX_DECIMALS = 2;
const AMOUNT_PATTERN = /^(-?)(\d+)(?:\.(\d+))?$/;

export const Amount = {
  /** Converts an amount received from the API to a string. Numbers are rounded to the cent. */
  normalize(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    if (typeof value === "string") return value;
    if (typeof value === "number") return Amount.fromCents(Math.round(value * CENTS_PER_UNIT));

    throw new TypeError(`Unexpected amount: ${typeof value}`);
  },

  /** "11.35" → 1135. Compare or add amounts without floats. */
  toCents(amount: string): number {
    const match = AMOUNT_PATTERN.exec(amount.trim());
    if (!match) throw new TypeError(`Invalid amount: "${amount}"`);

    const [, sign, units, rawDecimals = ""] = match;
    const decimals = rawDecimals.replace(/0+$/, "");
    if (decimals.length > MAX_DECIMALS) throw new TypeError(`Amount with more than 2 decimals: "${amount}"`);

    const cents = Number(units) * CENTS_PER_UNIT + Number(decimals.padEnd(MAX_DECIMALS, "0"));

    return sign === "-" ? -cents : cents;
  },

  /** 1135 → "11.35" */
  fromCents(cents: number): string {
    if (!Number.isInteger(cents)) throw new TypeError(`An amount in cents must be an integer: ${cents}`);

    const sign = cents < 0 ? "-" : "";
    const absolute = Math.abs(cents);
    const units = Math.floor(absolute / CENTS_PER_UNIT);

    return `${sign}${units}.${String(absolute % CENTS_PER_UNIT).padStart(MAX_DECIMALS, "0")}`;
  },

  /** "11.3" equals "11.30". */
  equals(a: string, b: string): boolean {
    return Amount.toCents(a) === Amount.toCents(b);
  },
} as const;
