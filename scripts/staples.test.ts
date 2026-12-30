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
  portions: [
    { label: "cup, sliced", count: 1, grams: 150 },
    { label: "medium", count: 1, grams: 118 },
    { label: "slices", count: 10, grams: 45 },
  ],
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

  it("takes the weight of a piece from USDA", () => {
    const portions = [{ usda: "medium" }, { name: "Kolečko", usda: "slices" }];
    expect(buildStaples([{ ...source, portions }], [banana])[0]!.portions).toEqual([
      { kind: "piece", amount: 118 },
      { name: "Kolečko", amount: 4.5 },
    ]);
  });

  it("can take a weight from a similar food", () => {
    const small: UsdaFood = { ...banana, fdcId: 2, portions: [{ label: "medium", count: 1, grams: 60 }] };
    const portions = [{ usda: "medium", fdcId: 2 }];
    expect(buildStaples([{ ...source, portions }], [banana, small])[0]!.portions).toEqual([{ kind: "piece", amount: 60 }]);
  });

  it("fails on a weight that USDA doesn't have, or has twice", () => {
    const withPiece: StapleSource = { ...source, portions: [{ usda: "medium" }] };
    const [, medium] = banana.portions!;
    expect(() => buildStaples([withPiece], [{ ...banana, portions: null }])).toThrow('0 portions called "medium"');
    expect(() => buildStaples([withPiece], [{ ...banana, portions: [medium!, medium!] }])).toThrow('2 portions called "medium"');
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
