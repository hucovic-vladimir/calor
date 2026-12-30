import { useCallback, useEffect, useMemo, useState } from "react";
import type { Food, FoodRef, UserFood } from "../types.ts";
import { rowToMeasure, type FoodFile, type FoodRow, type SourceFoods, type SourceInfo } from "./food-file.ts";
import { withFoodTable, type FoodTable } from "./nutridatabaze.ts";
import { indexFoods, mergeIndexes, type FoodIndex } from "./search.ts";

/** The read-only food lists shipped with the app. */
type ShippedFoods = {
  products: Food[];
  productIndex: FoodIndex;
  /** From all other sources. */
  others: Food[];
  /** Of the products from Open Food Facts. */
  version: string;
  productCount: number;
  /** All others. */
  sources: SourceInfo[];
};

/** Every food that can be searched: the shipped lists, the table the user added, and the user's own foods. */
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
  const [others, file] = await Promise.all([fetchSources(), fetchJson<FoodFile>("/data/foods.json")]);
  const products = file.rows.map((row, index) => rowToFood(row, index >= file.czech));
  return {
    products,
    productIndex: indexFoods(products),
    others: others.foods,
    version: file.version,
    productCount: file.count,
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

/** `userFoods` and `table` are undefined while loading. */
export function useCatalog(userFoods: UserFood[] | undefined, table: FoodTable | null | undefined): Catalog {
  const [shipped, setShipped] = useState<ShippedFoods | "loading" | "failed">("loading");
  const retry = useCallback(() => {
    setShipped("loading");
    loadShippedFoods().then(setShipped, () => setShipped("failed"));
  }, []);
  useEffect(retry, [retry]);

  const loaded = typeof shipped === "string" ? null : shipped;
  const listed = useMemo(() => {
    if (!loaded) return { foods: [], index: [] };
    const others = table ? withFoodTable(loaded.others, table) : loaded.others;
    return { foods: [...others, ...loaded.products], index: mergeIndexes(indexFoods(others), loaded.productIndex) };
  }, [loaded, table]);

  return useMemo(() => {
    const own = (userFoods ?? []).map(asFood);
    return {
      status: typeof shipped === "string" ? shipped : userFoods && table !== undefined ? "ready" : "loading",
      foods: new Map([...listed.foods, ...own].map((food) => [food.ref, food])),
      index: mergeIndexes(listed.index, indexFoods(own)),
      shipped: loaded,
      retry,
    };
  }, [shipped, loaded, listed, userFoods, table, retry]);
}
