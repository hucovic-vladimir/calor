import type { Food, FoodRef, LogEntry } from "../types.ts";

export type FoodUsage = {
  /** As it was when last logged, in case it has since left the food list. */
  food: Food;
  count: number;
  lastUsed: string;
  lastAmount: number;
};
export type UsageMap = ReadonlyMap<FoodRef, FoodUsage>;

export function summarizeUsage(entries: LogEntry[]): UsageMap {
  const usage = new Map<FoodRef, FoodUsage>();
  for (const { foodRef: ref, name, brand, per100, unit, amount, createdAt } of entries) {
    const known = usage.get(ref);
    const count = (known?.count ?? 0) + 1;
    if (known && known.lastUsed >= createdAt) known.count = count;
    else usage.set(ref, { food: { ref, name, brand, per100, unit }, count, lastUsed: createdAt, lastAmount: amount });
  }
  return usage;
}

/** Suggestions to show before anything is typed. No food appears in both lists. */
export function suggestFoods(usage: UsageMap, limit = 8): { recent: Food[]; frequent: Food[] } {
  const byRecency = [...usage.values()].sort((a, b) => (a.lastUsed < b.lastUsed ? 1 : -1));
  const recent = byRecency.slice(0, limit);
  const frequent = byRecency
    .slice(limit)
    .filter((item) => item.count > 1)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
  return { recent: recent.map((item) => item.food), frequent: frequent.map((item) => item.food) };
}
