import type { MoneyCents } from "./types";

export function isMoneyCents(value: unknown): value is MoneyCents {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

export function assertMoneyCents(
  value: unknown,
  path = "money",
): asserts value is MoneyCents {
  if (!isMoneyCents(value)) {
    throw new RangeError(
      `${path} must be a non-negative safe integer number of cents.`,
    );
  }
}

export function addMoneyCents(
  left: MoneyCents,
  right: MoneyCents,
  path = "money total",
): MoneyCents {
  assertMoneyCents(left, `${path} left operand`);
  assertMoneyCents(right, `${path} right operand`);

  const total = left + right;
  if (!Number.isSafeInteger(total)) {
    throw new RangeError(`${path} exceeds the safe integer range.`);
  }

  return total;
}

export function sumMoneyCents(
  values: readonly MoneyCents[],
  path = "money total",
): MoneyCents {
  return values.reduce(
    (total, value, index) =>
      addMoneyCents(total, value, `${path}[${index}]`),
    0,
  );
}

/** Rounds a non-negative cent value half-up to a whole-dollar cent value. */
export function roundCentsToWholeDollar(cents: MoneyCents): MoneyCents {
  assertMoneyCents(cents);

  const wholeDollars = Math.floor(cents / 100);
  const roundedDollars = wholeDollars + (cents % 100 >= 50 ? 1 : 0);
  const roundedCents = roundedDollars * 100;

  if (!Number.isSafeInteger(roundedCents)) {
    throw new RangeError("Rounded money exceeds the safe integer range.");
  }

  return roundedCents;
}
