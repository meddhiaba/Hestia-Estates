import { describe, expect, it } from "vitest";

import { buildQuery, formatArea, formatCurrencyTND } from "@/lib/format";

describe("format", () => {
  it("buildQuery omits empty and trims", () => {
    expect(buildQuery({ a: "", b: "  ", c: null, d: undefined, e: "x" })).toBe("?e=x");
  });

  it("formatCurrencyTND formats numbers", () => {
    const s = formatCurrencyTND(120000);
    expect(s).toMatch(/(TND|DT)/);
  });

  it("formatArea handles nulls", () => {
    expect(formatArea(null)).toBe("N/A");
  });
});
