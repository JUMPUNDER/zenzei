import { describe, expect, it } from "vitest";

import {
  formatCentsForInput,
  formatMoneyCents,
  parseDollarInputToCents,
} from "./money-input";

describe("money input helpers", () => {
  it.each([
    ["0", 0],
    ["12", 1_200],
    ["12.3", 1_230],
    ["12.34", 1_234],
    ["$ 12,345.67", 1_234_567],
    [" 1,000 ", 100_000],
  ])("parses %s as integer cents", (input, expected) => {
    expect(parseDollarInputToCents(input)).toBe(expected);
  });

  it.each(["", "-1", "1.234", "1,00", "$", "NaN", "12 34"])(
    "rejects invalid input %s",
    (input) => {
      expect(parseDollarInputToCents(input)).toBeNull();
    },
  );

  it("formats display and editable values consistently", () => {
    expect(formatMoneyCents(1_234_500)).toBe("$12,345");
    expect(formatMoneyCents(1_234_567)).toBe("$12,345.67");
    expect(formatMoneyCents(1_234_500, { showCents: true })).toBe(
      "$12,345.00",
    );
    expect(formatCentsForInput(1_234_567)).toBe("12,345.67");
  });
});
