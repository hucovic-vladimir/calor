import type { SourceFood, SourcePortion } from "./sources.ts";

/** An entry in data/staples-source.json: our Czech name for one USDA food. */
export type StapleSource = {
  /** Used in saved log entries, so never change or reuse one. */
  id: string;
  name: string;
  /**
   * Other forms of the name, and English ones. The main noun comes first ("egg raw"),
   * because that's what search looks at: "syrové vejce" would come up for "sýr".
   */
  aliases?: string[];
  fdcId: number;
  /** Expected USDA description. Guards against a mistyped fdcId. */
  usda: string;
  portions?: StaplePortion[];
};

export type StaplePortion = {
  /** Such as "Lžíce". Without one, it's shown as a piece. */
  name?: string;
  /** What USDA calls it, such as "large". Its weight comes from there. */
  usda: string;
  /** If another food has a better one: avocados sold here are like the Californian ones. */
  fdcId?: number;
};

export type UsdaFood = {
  fdcId: number;
  description: string;
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fibre: number | null;
  fat: number | null;
  /** Such as 10 raspberries, which are 19 g. */
  portions: { label: string; count: number; grams: number }[] | null;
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

export function buildStaples(sources: StapleSource[], usdaFoods: UsdaFood[]): SourceFood[] {
  const byFdcId = new Map(usdaFoods.map((food) => [food.fdcId, food]));

  function weigh(food: string, { name, usda, fdcId }: StaplePortion & { fdcId: number }): SourcePortion {
    const found = byFdcId.get(fdcId)?.portions?.filter(({ label }) => label === usda) ?? [];
    if (found.length !== 1) throw new Error(`${food}: USDA food ${fdcId} has ${found.length} portions called "${usda}"`);
    const { count, grams } = found[0]!;
    return { ...(name ? { name } : { kind: "piece" }), amount: round1(grams / count)! };
  }

  return sources.map(({ id, name, aliases, fdcId, usda, portions }) => {
    const food = byFdcId.get(fdcId);
    if (!food) throw new Error(`${name}: USDA food ${fdcId} not found`);
    if (food.description !== usda) {
      throw new Error(`${name}: USDA food ${fdcId} is "${food.description}", expected "${usda}"`);
    }
    const kcal = round1(food.kcal);
    if (kcal === null) throw new Error(`${name}: no calorie value`);
    const [protein, carbs, fat] = [round1(food.protein), round1(euCarbs(food.carbs, food.fibre)), round1(food.fat)];
    return {
      id,
      name,
      ...(aliases && { aliases }),
      unit: "g",
      per: 100,
      kcal,
      protein,
      carbs,
      fat,
      ...(portions && { portions: portions.map((portion) => weigh(name, { fdcId, ...portion })) }),
    };
  });
}
