import type { Food, FoodRef } from "../types.ts";

type IndexedFood = {
  food: Food;
  /** Normalised name. */
  name: string;
  /** Normalised name, brand and other names with a leading space, so " x" finds word beginnings. */
  text: string;
  /** Only for basic foods: the first word of its name and of each other name, its place in the list, and whether it's a common one. */
  basic: { starts: string[]; place: number; common: boolean } | null;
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

/** Everything a food can be found by. "McDonald's" is in it as "mcdonalds" too, because few people type the apostrophe. */
function searchableText({ name, brand, aliases = [] }: Food): string {
  const text = [name, brand ?? "", ...aliases].join(" ");
  const joined = text.replace(/(?<=\p{L})['’´`](?=\p{L})/gu, "");
  return ` ${normalize(text)}${joined === text ? "" : ` ${normalize(joined)}`}`;
}

/** Orders equally good matches: foods sold in Czechia come first, then shorter names. */
const byName = (a: IndexedFood, b: IndexedFood): number =>
  Number(a.food.foreign ?? false) - Number(b.food.foreign ?? false) ||
  a.name.length - b.name.length || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/** Normalising is the slow part, so do this once per food list. */
export function indexFoods(foods: Iterable<Food>): FoodIndex {
  return Array.from(foods, (food, place) => ({
    food,
    name: normalize(food.name),
    text: searchableText(food),
    basic: food.basic
      ? { starts: [food.name, ...(food.aliases ?? [])].map((name) => normalize(name).split(" ")[0]!), place, common: food.basic === true }
      : null,
  })).sort(byName);
}

export function mergeIndexes(a: FoodIndex, b: FoodIndex): FoodIndex {
  return [...a, ...b].sort(byName);
}

/**
 * Every typed word must appear in the name, the brand or another name. Order: foods logged
 * before, basic foods, names starting with the query, word beginnings, then anywhere.
 *
 * A basic food only counts as one if its main word was typed, which is the first in one of its names.
 * So "egg" finds eggs, but "sýr" (cheese) doesn't start with everything that's "syrové" (raw).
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
  const basics: { food: Food; place: number; common: boolean; named: boolean }[] = [];
  /** Their main word is only partly typed, such as "vejc", or it's another one: "egg" is in "eggplant". */
  const maybeBasics: typeof basics = [];
  const tiers: [Food[], Food[], Food[]] = [[], [], []];
  let isWord = false;
  for (const { food, name, text, basic } of index) {
    if (!words.every((word) => text.includes(word))) continue;
    const tier = name.startsWith(phrase) ? 0 : words.every((word) => text.includes(` ${word}`)) ? 1 : 2;
    const usage = lastUsed.get(food.ref);
    const named = `${name} `.startsWith(`${phrase} `);
    if (named) isWord = true;
    if (usage) logged.push({ food, tier, lastUsed: usage.lastUsed });
    else if (basic && tier < 2 && basic.starts.some((start) => words.includes(start))) basics.push({ food, ...basic, named });
    else if (basic && tier < 2 && basic.starts.some((start) => words.some((word) => start.startsWith(word)))) {
      maybeBasics.push({ food, ...basic, named });
    } else if (tiers[tier].length < limit) tiers[tier].push(food);
  }

  logged.sort((a, b) => a.tier - b.tier || (a.lastUsed < b.lastUsed ? 1 : -1));
  for (const list of [basics, maybeBasics]) {
    list.sort((a, b) => Number(b.common) - Number(a.common) || Number(b.named) - Number(a.named) || a.place - b.place);
  }
  const [starts, ...others] = tiers;
  return [
    ...logged.filter(({ tier }) => tier < 2),
    ...basics,
    ...logged.filter(({ tier }) => tier === 2),
    ...(isWord ? [] : maybeBasics),
    ...starts.map((food) => ({ food })),
    ...(isWord ? maybeBasics : []),
    ...others.flat().map((food) => ({ food })),
  ]
    .slice(0, limit)
    .map(({ food }) => food);
}
