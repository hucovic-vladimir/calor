import type { FoodRow } from "../src/foods/food-file.ts";

/** An entry in data/staples-source.json: our Czech name for one USDA food. */
export type StapleSource = {
  /** Used in saved log entries, so never change or reuse one. */
  id: string;
  name: string;
  fdcId: number;
  /** Expected USDA description. Guards against a mistyped fdcId. */
  usda: string;
};

export type UsdaFood = {
  fdcId: number;
  description: string;
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fibre: number | null;
  fat: number | null;
};

/**
 * US carbs include fibre, while EU labels (and so Open Food Facts) don't.
 * Subtracting it keeps staples comparable with packaged foods.
 */
export function euCarbs(carbs: number | null, fibre: number | null): number | null {
  if (carbs === null) return null;
  if (carbs === 0) return 0;
  return fibre === null ? null : Math.max(0, carbs - fibre);
}

const round1 = (value: number | null): number | null => (value === null ? null : Math.round(value * 10) / 10);

export function buildStaples(sources: StapleSource[], usdaFoods: UsdaFood[]): FoodRow[] {
  const byFdcId = new Map(usdaFoods.map((food) => [food.fdcId, food]));
  const ids = new Set<string>();
  return sources.map(({ id, name, fdcId, usda }) => {
    if (ids.has(id)) throw new Error(`Duplicate staple id: ${id}`);
    ids.add(id);
    const food = byFdcId.get(fdcId);
    if (!food) throw new Error(`${name}: USDA food ${fdcId} not found`);
    if (food.description !== usda) {
      throw new Error(`${name}: USDA food ${fdcId} is "${food.description}", expected "${usda}"`);
    }
    const kcal = round1(food.kcal);
    if (kcal === null) throw new Error(`${name}: no calorie value`);
    return [id, name, null, kcal, round1(food.protein), round1(euCarbs(food.carbs, food.fibre)), round1(food.fat)];
  });
}
