import type { Food, FoodRef } from "../types.ts";

type IndexedFood = {
  food: Food;
  /** Normalised name. */
  name: string;
  /** Normalised name and brand with a leading space, so " x" finds word beginnings. */
  text: string;
};
export type FoodIndex = IndexedFood[];

/** Letters that Unicode doesn't split into a base letter and an accent. */
const LETTERS: Record<string, string> = { ł: "l", đ: "d", ø: "o", æ: "ae", œ: "oe", ß: "ss" };

/** Lower case, no diacritics, and words separated by single spaces. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .replace(/[łđøæœß]/g, (letter) => LETTERS[letter] ?? letter)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Shorter names come first, which orders equally good matches. */
const byName = (a: IndexedFood, b: IndexedFood): number =>
  a.name.length - b.name.length || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/** Normalising is the slow part, so do this once per food list. */
export function indexFoods(foods: Iterable<Food>): FoodIndex {
  return Array.from(foods, (food) => {
    const name = normalize(food.name);
    return { food, name, text: ` ${name} ${normalize(food.brand ?? "")}` };
  }).sort(byName);
}

export function mergeIndexes(a: FoodIndex, b: FoodIndex): FoodIndex {
  return [...a, ...b].sort(byName);
}

/**
 * Every typed word must appear in the name or brand. Order: foods logged
 * before, names starting with the query, word beginnings, then anywhere.
 */
export function searchFoods(
  index: FoodIndex,
  query: string,
  lastUsed: ReadonlyMap<FoodRef, { lastUsed: string }>,
  limit = 50,
): Food[] {
  const phrase = normalize(query);
  if (!phrase) return [];
  const words = phrase.split(" ");

  const logged: { food: Food; tier: number; lastUsed: string }[] = [];
  const tiers: [Food[], Food[], Food[]] = [[], [], []];
  for (const { food, name, text } of index) {
    if (!words.every((word) => text.includes(word))) continue;
    const tier = name.startsWith(phrase) ? 0 : words.every((word) => text.includes(` ${word}`)) ? 1 : 2;
    const usage = lastUsed.get(food.ref);
    if (usage) logged.push({ food, tier, lastUsed: usage.lastUsed });
    else if (tiers[tier].length < limit) tiers[tier].push(food);
  }

  logged.sort((a, b) => a.tier - b.tier || (a.lastUsed < b.lastUsed ? 1 : -1));
  return [...logged.map((match) => match.food), ...tiers.flat()].slice(0, limit);
}
