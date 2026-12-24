import type { Food, FoodRef } from "../types.ts";
import type { FoodFile } from "./food-file.ts";
import { indexFoods, type FoodIndex } from "./search.ts";

/** The read-only food lists shipped with the app, ready for search. */
export type Catalog = {
  foods: ReadonlyMap<FoodRef, Food>;
  index: FoodIndex;
};

async function fetchFoods(path: string, prefix: "off" | "base"): Promise<Food[]> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  const file = (await response.json()) as FoodFile;
  return file.rows.map(([id, name, brand, kcal, protein, carbs, fat]) => ({
    ref: `${prefix}:${id}`,
    name,
    brand,
    per100: { kcal, protein, carbs, fat },
  }));
}

export async function loadCatalog(): Promise<Catalog> {
  const lists = await Promise.all([
    fetchFoods("/data/staples.json", "base"),
    fetchFoods("/data/foods.json", "off"),
  ]);
  const foods = lists.flat();
  return { foods: new Map(foods.map((food) => [food.ref, food])), index: indexFoods(foods) };
}
