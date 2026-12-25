import { useCallback, useEffect, useMemo, useState } from "react";
import type { Food, FoodRef, UserFood } from "../types.ts";
import { rowToMeasure, type FoodFile } from "./food-file.ts";
import { indexFoods, mergeIndexes, type FoodIndex } from "./search.ts";

/** The read-only food lists shipped with the app. */
type ShippedFoods = {
  foods: Food[];
  index: FoodIndex;
  version: string;
  productCount: number;
  stapleCount: number;
};

/** Every food that can be searched: the shipped lists plus the user's own. */
export type Catalog = {
  /** While loading or after a failure, only the user's own foods are here. */
  status: "loading" | "ready" | "failed";
  foods: ReadonlyMap<FoodRef, Food>;
  index: FoodIndex;
  shipped: ShippedFoods | null;
  retry: () => void;
};

async function fetchFoods(path: string, prefix: "off" | "base"): Promise<{ file: FoodFile; foods: Food[] }> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  const file = (await response.json()) as FoodFile;
  const foods = file.rows.map((row) => {
    const [id, name, brand, kcal, protein, carbs, fat, photoNumber] = row;
    const photo = typeof photoNumber === "number" ? `${id}.${photoNumber}` : undefined;
    return { ref: `${prefix}:${id}`, name, brand, per100: { kcal, protein, carbs, fat }, photo, ...rowToMeasure(row) };
  });
  return { file, foods };
}

async function loadShippedFoods(): Promise<ShippedFoods> {
  const [staples, products] = await Promise.all([
    fetchFoods("/data/staples.json", "base"),
    fetchFoods("/data/foods.json", "off"),
  ]);
  const foods = [...staples.foods, ...products.foods];
  return {
    foods,
    index: indexFoods(foods),
    version: products.file.version,
    productCount: products.file.count,
    stapleCount: staples.file.count,
  };
}

export const userFoodRef = (id: string): FoodRef => `user:${id}`;

const asFood = ({ id, name, brand, per100, unit, portions }: UserFood): Food => ({
  ref: userFoodRef(id),
  name,
  brand,
  per100,
  unit,
  portions,
});

/** `userFoods` is undefined while loading. */
export function useCatalog(userFoods: UserFood[] | undefined): Catalog {
  const [shipped, setShipped] = useState<ShippedFoods | "loading" | "failed">("loading");
  const retry = useCallback(() => {
    setShipped("loading");
    loadShippedFoods().then(setShipped, () => setShipped("failed"));
  }, []);
  useEffect(retry, [retry]);

  return useMemo(() => {
    const own = (userFoods ?? []).map(asFood);
    const ownIndex = indexFoods(own);
    const loaded = typeof shipped === "string" ? null : shipped;
    return {
      status: typeof shipped === "string" ? shipped : userFoods ? "ready" : "loading",
      foods: new Map([...(loaded?.foods ?? []), ...own].map((food) => [food.ref, food])),
      index: loaded ? mergeIndexes(loaded.index, ownIndex) : ownIndex,
      shipped: loaded,
      retry,
    };
  }, [shipped, userFoods, retry]);
}
