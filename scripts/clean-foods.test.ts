import { describe, expect, it } from "vitest";
import { serializeFoodFile } from "../src/foods/food-file.ts";
import { cleanText } from "../src/foods/clean.ts";
import { cleanProducts, type RawProduct } from "./clean-foods.ts";

function product(overrides: Partial<RawProduct> = {}): RawProduct {
  return {
    code: "8590000000001",
    name: "Rohlík",
    brand: "Pekárna",
    kcal: "280",
    kj: null,
    energy: null,
    protein: "9",
    carbs: "55",
    fat: "2",
    quantity: null,
    serving: null,
    categories: null,
    modified: "1",
    czech: true,
    ...overrides,
  };
}

const cleanOne = (overrides: Partial<RawProduct>) => cleanProducts([product(overrides)]);

describe("cleanProducts", () => {
  it("keeps barcodes as text, with leading zeros", () => {
    expect(cleanOne({ code: "0012345678905" }).rows[0]?.[0]).toBe("0012345678905");
  });

  it("trims names and brands, and drops empty names", () => {
    expect(cleanOne({ name: "  Bílý   jogurt ", brand: " " }).rows[0]?.slice(1, 3)).toEqual(["Bílý jogurt", null]);
    expect(cleanOne({ name: "   " }).dropped["no name"]).toBe(1);
    expect(cleanOne({ name: null }).dropped["no name"]).toBe(1);
  });

  it("puts products marked for Czechia first, each group by barcode", () => {
    const { rows, czech } = cleanProducts([
      product({ code: "1", czech: false }),
      product({ code: "3" }),
      product({ code: "0", czech: false }),
      product({ code: "2" }),
    ]);
    expect(rows.map(([code]) => code)).toEqual(["2", "3", "0", "1"]);
    expect(czech).toBe(2);
  });

  it("puts a space after commas in brand lists", () => {
    expect(cleanOne({ brand: "Gran Moravia,brazzale , Olma" }).rows[0]?.[2]).toBe("Gran Moravia, brazzale, Olma");
  });

  it("uses kJ when kcal is missing", () => {
    const result = cleanOne({ kcal: null, kj: "1000" });
    expect(result.rows[0]?.[3]).toBe(239);
    expect(result.kcalFromKj).toBe(1);
    expect(cleanOne({ kcal: null, energy: "1000" }).rows[0]?.[3]).toBe(239);
  });

  it("drops products with no calorie value", () => {
    expect(cleanOne({ kcal: null, kj: null }).dropped["no calorie value"]).toBe(1);
    expect(cleanOne({ kcal: "", kj: "" }).dropped["no calorie value"]).toBe(1);
  });

  it("keeps a real zero", () => {
    expect(cleanOne({ kcal: "0", protein: "0", carbs: "0", fat: "0" }).rows[0]?.slice(3, 7)).toEqual([0, 0, 0, 0]);
  });

  it("stores missing macros as null, not 0", () => {
    expect(cleanOne({ protein: null, fat: "" }).rows[0]?.slice(4, 7)).toEqual([null, 55, null]);
  });

  it("drops impossible values", () => {
    expect(cleanOne({ kcal: "-1" }).dropped["negative value"]).toBe(1);
    expect(cleanOne({ fat: "-0.1" }).dropped["negative value"]).toBe(1);
    expect(cleanOne({ kcal: "901" }).dropped["over 900 kcal"]).toBe(1);
    expect(cleanOne({ carbs: "100.1" }).dropped["macro over 100 g"]).toBe(1);
    expect(cleanOne({ kcal: "900", protein: "0", carbs: "0", fat: "100" }).rows).toHaveLength(1);
  });

  it("rounds to one decimal place", () => {
    expect(cleanOne({ kcal: "182.149", protein: "1.25", carbs: "3.04", fat: "0.06" }).rows[0]?.slice(3, 7)).toEqual([
      182.1, 1.3, 3, 0.1,
    ]);
  });

  it("keeps the most recently modified copy of a duplicate barcode", () => {
    const result = cleanProducts([
      product({ name: "Old", modified: "5" }),
      product({ name: "New", modified: "9" }),
      product({ name: "Older", modified: "2" }),
    ]);
    expect(result.rows.map((row) => row[1])).toEqual(["New"]);
    expect(result.dropped["duplicate barcode"]).toBe(2);
  });
});

describe("kJ entered as kcal", () => {
  const yogurt = { protein: "3", carbs: "14", fat: "3" }; // macros give 95 kcal

  it("corrects a swapped value", () => {
    expect(cleanOne({ ...yogurt, kcal: "400", kj: "96" }).rows[0]?.[3]).toBe(95.6);
  });

  it("corrects a value when both fields hold kJ, or kJ is missing", () => {
    expect(cleanOne({ ...yogurt, kcal: "400", kj: "400" }).rows[0]?.[3]).toBe(95.6);
    expect(cleanOne({ ...yogurt, kcal: "400", kj: null }).rows[0]?.[3]).toBe(95.6);
  });

  it("ignores the energy field, which is derived from the kcal being checked", () => {
    expect(cleanOne({ ...yogurt, kcal: "400", energy: "1673.6" }).rows[0]?.[3]).toBe(95.6);
  });

  it("corrects before applying the 900 kcal limit", () => {
    expect(cleanOne({ kcal: "2136", kj: "2133", protein: "20", carbs: "1", fat: "48" }).rows[0]?.[3]).toBe(510.5);
  });

  it("leaves the value alone when the kJ field supports it (inulin)", () => {
    expect(cleanOne({ kcal: "174", kj: "707.2", protein: "0", carbs: "9.5", fat: "0" }).rows[0]?.[3]).toBe(174);
  });

  it("leaves the value alone when a macro is missing", () => {
    expect(cleanOne({ ...yogurt, fat: null, kcal: "400", kj: "96" }).rows[0]?.[3]).toBe(400);
  });
});

describe("cleanText", () => {
  it("decodes HTML entities left in the source", () => {
    expect(cleanText("&quot;Schwarma&quot; &amp; čočka &#39;x&#39;")).toBe("\"Schwarma\" & čočka 'x'");
  });
});

describe("serializeFoodFile", () => {
  it("writes valid JSON with a version and count", () => {
    const { rows } = cleanProducts([product(), product({ code: "8590000000002" })]);
    expect(JSON.parse(serializeFoodFile("2026-12-24", rows, 1))).toEqual({ version: "2026-12-24", count: 2, czech: 1, rows });
  });
});
