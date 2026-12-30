import { useCallback, useEffect, useMemo, useState } from "react";
import type { Food, FoodRef, UserFood } from "../types.ts";
import { rowToMeasure, type FoodFile, type FoodRow, type SourceFoods, type SourceInfo } from "./food-file.ts";
import { indexFoods, mergeIndexes, type FoodIndex } from "./search.ts";

/** The read-only food lists shipped with the app. */
type ShippedFoods = {
  foods: Food[];
  index: FoodIndex;
  /** Of the products from Open Food Facts. */
  version: string;
  productCount: number;
  /** All others. */
  sources: SourceInfo[];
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

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return (await response.json()) as T;
}

function rowToFood(row: FoodRow, foreign: boolean): Food {
  const [code, name, brand, kcal, protein, carbs, fat, photoNumber] = row;
  const photo = typeof photoNumber === "number" ? `${code}.${photoNumber}` : undefined;
  return { ref: `off:${code}`, name, brand, per100: { kcal, protein, carbs, fat }, photo, foreign, ...rowToMeasure(row) };
}

async function fetchSources(): Promise<{ sources: SourceInfo[]; foods: Food[] }> {
  const sources = await fetchJson<SourceInfo[]>("/data/sources.json");
  const files = await Promise.all(sources.map(({ source }) => fetchJson<SourceFoods>(`/data/${source}.json`)));
  const foods = files.flatMap(({ source, basic = false, foods }) =>
    foods.map(({ id, ...food }): Food => ({ ref: `${source}:${id}`, basic, ...food })),
  );
  return { sources, foods };
}

async function loadShippedFoods(): Promise<ShippedFoods> {
  const [others, products] = await Promise.all([fetchSources(), fetchJson<FoodFile>("/data/foods.json")]);
  const foods = [...others.foods, ...products.rows.map((row, index) => rowToFood(row, index >= products.czech))];
  return {
    foods,
    index: indexFoods(foods),
    version: products.version,
    productCount: products.count,
    sources: others.sources,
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
