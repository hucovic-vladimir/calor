import { describe, expect, it } from "vitest";
import { readProduct } from "./lookup.ts";

const answer = (nutriments: object, product: object = {}) => ({
  code: "8594001021642",
  status: 1,
  product: { product_name: " Tvaroh &amp; med ", brands: "Olma,Madeta", nutriments, ...product },
});

describe("readProduct", () => {
  it("reads the values per 100 g and keeps unknown ones unknown", () => {
    expect(readProduct(answer({ "energy-kcal_100g": 123.44, proteins_100g: "9.1", fat_100g: 0 }))).toEqual({
      status: "found",
      name: "Tvaroh & med",
      brand: "Olma, Madeta",
      per100: { kcal: 123.4, protein: 9.1, carbs: null, fat: 0 },
      measure: {},
    });
  });
  it("reads the sizes", () => {
    const sizes = { quantity: "4 x 125 g", serving_size: "1 pot (30 g)", categories_tags: ["en:yogurts"] };
    expect(readProduct(answer({}, sizes))).toHaveProperty("measure", {
      unit: "g",
      portions: [
        { kind: "package", amount: 500 },
        { kind: "piece", amount: 125 },
        { kind: "serving", amount: 30 },
      ],
    });
    const iceCream = { quantity: "900 ml", categories_tags: ["en:desserts", "en:ice-creams"] };
    expect(readProduct(answer({}, iceCream))).toHaveProperty("measure", {});
  });
  it("applies the same rules as the food list", () => {
    const kcal = (nutriments: object) => {
      const result = readProduct(answer(nutriments));
      return result.status === "found" ? result.per100?.kcal : result.status;
    };
    expect(kcal({ "energy-kj_100g": 418.4 })).toBe(100);
    expect(kcal({ energy_100g: 836.8 })).toBe(200);
    // Kilojoules typed into the calorie field.
    expect(kcal({ "energy-kcal_100g": 1046, proteins_100g: 9, carbohydrates_100g: 50, fat_100g: 1.6 })).toBe(250);
    expect(kcal({ "energy-kcal_100g": 2000 })).toBeUndefined();
  });
  it("never uses estimated nutrients", () => {
    const estimated = { nutriments_estimated: { "energy-kcal_100g": 50 } };
    expect(readProduct(answer({}, estimated))).toMatchObject({ status: "found", per100: null });
  });
  it("recognises a missing product", () => {
    expect(readProduct({ code: "1", status: 0 })).toEqual({ status: "missing" });
    expect(readProduct({ status: 1 })).toEqual({ status: "missing" });
    expect(readProduct(null)).toEqual({ status: "missing" });
  });
});
