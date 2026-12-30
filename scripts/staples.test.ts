import { describe, expect, it } from "vitest";
import { buildStaples, euCarbs, type StapleSource, type UsdaFood } from "./staples.ts";

const source: StapleSource = { id: "banan", name: "Banán", fdcId: 1, usda: "Bananas, raw" };
const banana: UsdaFood = {
  fdcId: 1,
  description: "Bananas, raw",
  kcal: 89,
  protein: 1.09,
  carbs: 22.84,
  fibre: 2.6,
  fat: 0.33,
};

describe("buildStaples", () => {
  it("uses the Czech name and EU-style carbs", () => {
    expect(buildStaples([source], [banana])).toEqual([
      { id: "banan", name: "Banán", unit: "g", per: 100, kcal: 89, protein: 1.1, carbs: 20.2, fat: 0.3 },
    ]);
  });

  it("keeps the other names", () => {
    expect(buildStaples([{ ...source, aliases: ["banana"] }], [banana])[0]).toMatchObject({ aliases: ["banana"] });
  });

  it("fails on a wrong id instead of using another food's values", () => {
    expect(() => buildStaples([source], [{ ...banana, description: "Beef, raw" }])).toThrow("expected");
    expect(() => buildStaples([source], [])).toThrow("not found");
  });
});

describe("euCarbs", () => {
  it("is unknown when fibre is unknown, unless there are no carbs at all", () => {
    expect(euCarbs(15, null)).toBeNull();
    expect(euCarbs(null, 2)).toBeNull();
    expect(euCarbs(0, null)).toBe(0);
  });
});
