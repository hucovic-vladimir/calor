import { describe, expect, it } from "vitest";
import type { FoodRow } from "../src/foods/food-file.ts";
import { TYPICAL_FOODS } from "./typical-foods.ts";
import { makeTypical, quantile, type TypicalFood } from "./typical.ts";

let code = 0;
const row = (name: string, brand: string, kcal: number, protein: number | null, carbs: number | null, fat: number | null): FoodRow =>
  [String(++code), name, brand, kcal, protein, carbs, fat, 0] as FoodRow;

const butter: TypicalFood = { id: "maslo", name: "Máslo", match: /\bmaslo\b/, not: /arasid/, fat: [80, 85] };
const butters = [
  row("Máslo", "A", 740, 0.6, 0.6, 82),
  row("MASLO čerstvé", "B", 742, 0.7, 0.7, 82),
  row("Máslo", "C", 744, 0.7, 0.7, 82),
  row("Selské máslo", "D", 746, 0.8, 0.7, 82.2),
  row("Máslo", "E", 762, 0.7, 0.7, 84),
];
const make = (food: TypicalFood, rows: FoodRow[], czech = rows.length) => makeTypical([food], rows, czech).foods[0];

describe("makeTypical", () => {
  it("uses the median of each value", () => {
    expect(make({ ...butter, aliases: ["butter"], portions: [{ name: "Lžička", amount: 5 }] }, butters)).toEqual({
      id: "maslo",
      name: "Máslo",
      aliases: ["butter"],
      unit: "g",
      per: 100,
      kcal: 744,
      protein: 0.7,
      carbs: 0.7,
      fat: 82,
      portions: [{ name: "Lžička", amount: 5 }],
    });
  });

  it("leaves out other foods, outliers and labels that can't be right", () => {
    const others = [
      row("Arašídové máslo", "F", 740, 0.7, 0.7, 82),
      row("Máslo light", "F", 400, 0.7, 0.7, 44),
      row("Máslo", "F", 741, 0.7, 20, 80),
      row("Máslo", "G", 3100, 0.7, 0.7, 82),
      row("Máslo", "H", 740, null, 0.7, 82),
    ];
    const { foods, report } = makeTypical([butter], [...butters, ...others], 10);
    expect(foods[0]).toEqual(make(butter, butters));
    expect(report).toEqual(["Máslo: 744 kcal, from 5 of 6 products, half of them 742 to 746"]);
  });

  it("counts a product once, even if it's listed for each package size", () => {
    const again = Array.from({ length: 9 }, () => row("Máslo 250 g", "E", 762, 0.7, 0.7, 84));
    expect(make(butter, [...butters, ...again])).toEqual(make(butter, butters));
  });

  it("makes nothing from too few products or from very different ones", () => {
    expect(makeTypical([butter], butters.slice(1), 4)).toEqual({ foods: [], report: ["Máslo: left out, only 4 products"] });
    const cheeses = [200, 250, 300, 350, 400].map((kcal, index) => row("Sýr", `${index}`, kcal, 25, 0, (kcal - 100) / 9));
    const cheese: TypicalFood = { id: "syr", name: "Sýr", match: /syr/ };
    expect(makeTypical([cheese], cheeses, 5)).toEqual({ foods: [], report: ["Sýr: left out, too different (250 to 350 kcal)"] });
  });

  it("uses Slovak products only for foods with few different ones", () => {
    expect(make(butter, butters, 4)).toBeUndefined();
    expect(make({ ...butter, few: true }, butters, 0)).toMatchObject({ kcal: 744 });
    expect(make({ ...butter, few: true }, butters.slice(0, 3), 0)).toMatchObject({ kcal: 742 });
    expect(make({ ...butter, few: true }, butters.slice(0, 2), 0)).toBeUndefined();
  });
});

describe("quantile", () => {
  it("interpolates between values", () => {
    expect(quantile([4, 1, 2], 0.5)).toBe(2);
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(quantile([1, 2, 3, 4, 5], 0.25)).toBe(2);
  });
});

describe("TYPICAL_FOODS", () => {
  it("has a different id and name for each food", () => {
    expect(new Set(TYPICAL_FOODS.map(({ id }) => id)).size).toBe(TYPICAL_FOODS.length);
    expect(new Set(TYPICAL_FOODS.map(({ name }) => name)).size).toBe(TYPICAL_FOODS.length);
  });
});
