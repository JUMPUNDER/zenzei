import { isMoneyCents, type MoneyCents } from "../domain/tax";

const DOLLAR_INPUT_PATTERN = /^(?:\$\s*)?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$/;

/** Parse a non-negative dollar input without using floating-point arithmetic. */
export function parseDollarInputToCents(value: string): MoneyCents | null {
  const normalized = value.trim();
  const match = DOLLAR_INPUT_PATTERN.exec(normalized);
  if (!match) {
    return null;
  }

  const [wholePart = "", fractionalPart = ""] = normalized
    .replace(/^\$\s*/, "")
    .replaceAll(",", "")
    .split(".");
  const wholeDollars = Number(wholePart);
  const fractionCents = Number(fractionalPart.padEnd(2, "0"));
  const cents = wholeDollars * 100 + fractionCents;

  return isMoneyCents(cents) ? cents : null;
}

export function formatMoneyCents(
  cents: MoneyCents,
  options: { showCents?: boolean; sign?: "standard" | "accounting" } = {},
): string {
  if (!isMoneyCents(cents)) {
    throw new RangeError("Money must be a non-negative safe integer of cents.");
  }

  const showCents = options.showCents ?? cents % 100 !== 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    currencySign: options.sign ?? "standard",
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(cents / 100);
}

export function formatCentsForInput(cents: MoneyCents): string {
  if (!isMoneyCents(cents)) {
    throw new RangeError("Money must be a non-negative safe integer of cents.");
  }

  const whole = Math.floor(cents / 100).toLocaleString("en-US");
  return `${whole}.${String(cents % 100).padStart(2, "0")}`;
}
