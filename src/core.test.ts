import { describe, expect, it } from "vitest";
import { addDays, isDay, localDay } from "./dates.ts";
import { formatGrams, formatKcal, formatTotalGrams, parseAmount } from "./numbers.ts";
import { nutrientsFor, sumNutrients } from "./nutrition.ts";
import type { Nutrients } from "./types.ts";

const per100 = (overrides: Partial<Nutrients> = {}): Nutrients => ({
  kcal: 250,
  protein: 10,
  carbs: 30,
  fat: 5,
  ...overrides,
});

describe("nutrition", () => {
  it("scales by amount: 40 g of a 250 kcal food is 100 kcal", () => {
    expect(nutrientsFor(per100(), 40)).toEqual({ kcal: 100, protein: 4, carbs: 12, fat: 2 });
  });

  it("keeps unknown macros unknown", () => {
    expect(nutrientsFor(per100({ fat: null }), 40).fat).toBeNull();
  });

  it("counts missing values instead of adding zero", () => {
    const totals = sumNutrients([
      { per100: per100(), amount: 100 },
      { per100: per100({ fat: null }), amount: 100 },
    ]);
    expect(totals.fat).toEqual({ value: 5, known: 1, missing: 1 });
    expect(totals.kcal).toEqual({ value: 500, known: 2, missing: 0 });
  });
});

describe("numbers", () => {
  it("accepts a decimal comma and a decimal point", () => {
    expect(parseAmount("12,5")).toBe(12.5);
    expect(parseAmount("12.5")).toBe(12.5);
    expect(parseAmount(" 100 ")).toBe(100);
    expect(parseAmount(",5")).toBe(0.5);
    expect(parseAmount("12,")).toBe(12);
  });

  it("rejects anything that isn't an amount above zero", () => {
    for (const text of ["", " ", "0", "0,0", "-5", "abc", "1,2,3", "1.000,5", "1e3", "."]) {
      expect(parseAmount(text), text).toBeNull();
    }
  });

  it("formats values", () => {
    expect(formatKcal(1234.5)).toBe("1,235");
    expect(formatGrams(4.25)).toBe("4.3 g");
    expect(formatGrams(9.96)).toBe("10 g");
    expect(formatGrams(42.4)).toBe("42 g");
    expect(formatGrams(null)).toBe("unknown");
  });

  it("marks incomplete totals, rounding down so the claim stays true", () => {
    expect(formatTotalGrams({ value: 42.8, known: 2, missing: 0 })).toBe("43 g");
    expect(formatTotalGrams({ value: 42.8, known: 2, missing: 1 })).toBe("≥ 42 g");
    expect(formatTotalGrams({ value: 4.2, known: 1, missing: 1 })).toBe("≥ 4.2 g");
    expect(formatTotalGrams({ value: 0, known: 0, missing: 1 })).toBe("unknown");
    expect(formatTotalGrams({ value: 0, known: 0, missing: 0 })).toBe("0 g");
  });
});

describe("dates", () => {
  it("uses the local day, not the UTC day", () => {
    expect(localDay(new Date(2026, 11, 25, 0, 30))).toBe("2026-12-25");
    expect(localDay(new Date(2026, 11, 25, 23, 59))).toBe("2026-12-25");
  });

  it("moves across months, years and daylight saving changes", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(addDays("2027-03-28", 1)).toBe("2027-03-29");
    expect(addDays("2026-10-25", -1)).toBe("2026-10-24");
  });

  it("validates days from the address bar", () => {
    expect(isDay("2026-12-24")).toBe(true);
    for (const text of [null, "", "2026-02-30", "2026-1-1", "today"]) expect(isDay(text)).toBe(false);
  });
});
