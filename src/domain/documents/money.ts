export const MONEY_TOKEN_SOURCE =
  String.raw`(?:\(\s*\$?\s*(?:\d{1,3}(?:,\d{3})+|\d+|\.\d{1,2})(?:\.\d{1,2})?\s*\)|-?\s*\$?\s*(?:\d{1,3}(?:,\d{3})+|\d+|\.\d{1,2})(?:\.\d{1,2})?)`;

/** Parses a display amount exactly, including commas, cents, and parentheses. */
export function parseMoneyToCents(input: string): number | null {
  let value = input.trim();
  let negative = false;

  if (value.startsWith("(") && value.endsWith(")")) {
    negative = true;
    value = value.slice(1, -1).trim();
  }
  if (value.startsWith("-")) {
    if (negative) {
      return null;
    }
    negative = true;
    value = value.slice(1).trim();
  }
  value = value.replace(/^\$\s*/, "");

  if (
    !/^(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?|\.\d{1,2})$/.test(
      value,
    )
  ) {
    return null;
  }

  const normalized = value.replace(/,/g, "");
  const [wholePart = "0", fractionPart = ""] = normalized.split(".");
  const whole = wholePart === "" ? "0" : wholePart;
  const fraction = fractionPart.padEnd(2, "0");
  const wholeNumber = Number(whole);
  const fractionNumber = Number(fraction || "0");
  const cents = wholeNumber * 100 + fractionNumber;
  const signed = negative ? -cents : cents;

  if (!Number.isSafeInteger(signed)) {
    return null;
  }
  return signed;
}
