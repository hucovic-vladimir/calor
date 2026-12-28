import { describe, expect, it } from "vitest";
import { parseFoodFields, type FoodFields } from "./foods/food-input.ts";
import { averageDay, axisTicks, rangeTicks, sumKcalByDay, summarizeDays, summarizeWeights } from "./history.ts";
import type { LogEntry } from "./types.ts";

const entry = (date: string, kcal: number, fat: number | null = 1): LogEntry => ({
  id: `${date}-${kcal}`,
  date,
  createdAt: date,
  updatedAt: date,
  foodRef: "off:1",
  name: "Food",
  brand: null,
  amount: 100,
  per100: { kcal, protein: 10, carbs: 20, fat },
});

describe("summarizeDays", () => {
  it("lists every calendar day, oldest first, and marks days without entries", () => {
    const days = summarizeDays([entry("2026-12-31", 100), entry("2026-12-31", 50), entry("2027-01-02", 70)], "2027-01-02", 4);
    expect(days.map((item) => [item.day, item.totals?.kcal.value ?? null])).toEqual([
      ["2026-12-30", null],
      ["2026-12-31", 150],
      ["2027-01-01", null],
      ["2027-01-02", 70],
    ]);
  });
});

describe("averageDay", () => {
  it("counts only days with entries", () => {
    const average = averageDay(summarizeDays([entry("2026-12-20", 1000), entry("2026-12-24", 2000)], "2026-12-24", 7));
    expect(average?.dayCount).toBe(2);
    expect(average?.totals.kcal.value).toBe(1500);
    expect(average?.totals.protein.value).toBe(10);
  });

  it("stays marked as incomplete when any food had no value", () => {
    const average = averageDay(summarizeDays([entry("2026-12-23", 1, null), entry("2026-12-24", 1, 4)], "2026-12-24", 7));
    expect(average?.totals.fat).toEqual({ value: 2, known: 1, missing: 1 });
  });

  it("has no average without entries", () => {
    expect(averageDay(summarizeDays([], "2026-12-24", 7))).toBeNull();
  });
});

describe("axisTicks", () => {
  it("uses round steps", () => {
    expect(axisTicks(2300)).toEqual([0, 1000, 2000]);
    expect(axisTicks(1900)).toEqual([0, 500, 1000, 1500]);
    expect(axisTicks(180)).toEqual([0, 50, 100, 150]);
  });
});

describe("parseFoodFields", () => {
  const fields = (overrides: Partial<FoodFields> = {}): FoodFields => ({
    name: " Domácí guláš ",
    brand: "",
    package: "",
    kcal: "120,5",
    protein: "9",
    carbs: "",
    fat: "0",
    ...overrides,
  });

  it("reads the form, keeping empty macros unknown and zeros as zero", () => {
    expect(parseFoodFields(fields())).toEqual({
      food: { name: "Domácí guláš", brand: null, packageSize: null, per100: { kcal: 120.5, protein: 9, carbs: null, fat: 0 } },
    });
  });

  it("reads the package size, which is optional", () => {
    expect(parseFoodFields(fields({ package: "12,5" }))).toHaveProperty("food.packageSize", 12.5);
    expect(parseFoodFields(fields({ package: "0" }))).toHaveProperty("errors.package");
    expect(parseFoodFields(fields({ package: "one" }))).toHaveProperty("errors.package");
  });

  it("needs a name and calories, and allows 0 kcal", () => {
    expect(parseFoodFields(fields({ name: " ", kcal: "" }))).toEqual({
      errors: { name: "Enter a name.", kcal: "Enter the calories." },
    });
    expect(parseFoodFields(fields({ kcal: "0" }))).toHaveProperty("food");
  });

  it("refuses impossible values and suggests the kJ mix-up", () => {
    const result = parseFoodFields(fields({ kcal: "1046", protein: "101", fat: "-1" }));
    expect(result).toEqual({
      errors: {
        kcal: "No food has over 900 kcal. Did you enter the kJ value?",
        protein: "Can't be over 100 g.",
        fat: "Enter a number, or leave empty.",
      },
    });
  });
});

describe("sumKcalByDay", () => {
  it("has only days with entries", () => {
    const entries = [entry("2026-12-20", 1000), entry("2026-12-20", 500), entry("2026-12-22", 70)];
    expect([...sumKcalByDay(entries)]).toEqual([["2026-12-20", 1500], ["2026-12-22", 70]]);
  });
});

describe("summarizeWeights", () => {
  const weighIns = [1, 5, 9].map((day) => ({ date: `2026-12-0${day}`, weightKg: 80 - day / 10, updatedAt: "" }));

  it("has a trend from the first to the last weigh-in", () => {
    const days = summarizeWeights(weighIns, ["2026-11-30", "2026-12-01", "2026-12-03", "2026-12-09", "2026-12-10"]);
    expect(days.map(({ weighedKg }) => weighedKg)).toEqual([null, 79.9, null, 79.1, null]);
    expect(days.map(({ trendKg }) => trendKg !== null)).toEqual([false, true, true, true, false]);
  });

  it("has no trend with two weigh-ins", () => {
    expect(summarizeWeights(weighIns.slice(0, 2), ["2026-12-01"])).toEqual([{ day: "2026-12-01", weighedKg: 79.9, trendKg: null }]);
    expect(summarizeWeights([], ["2026-12-01"])).toEqual([{ day: "2026-12-01", weighedKg: null, trendKg: null }]);
  });
});

describe("rangeTicks", () => {
  it("has round values, and never makes a small range look big", () => {
    expect(rangeTicks(80, 80)).toEqual({ bottom: 79, top: 81, ticks: [79, 79.5, 80, 80.5, 81] });
    expect(rangeTicks(78.2, 85.1).ticks).toEqual([78, 80, 82, 84]);
    for (const [min, max] of [[70, 71.3], [55.5, 90], [60, 62.5]] as const) {
      const { bottom, top, ticks } = rangeTicks(min, max);
      expect(bottom).toBeLessThan(min);
      expect(top).toBeGreaterThan(max);
      expect(ticks.length).toBeGreaterThanOrEqual(2);
      expect(ticks.length).toBeLessThanOrEqual(6);
    }
  });
});
