/**
 * The only way the app reads or writes user data. Nothing outside this folder
 * may import Dexie, so that sync can be added here later.
 */
import { useLiveQuery } from "dexie-react-hooks";
import { localDay } from "../dates.ts";
import { summarizeUsage, type UsageMap } from "../foods/usage.ts";
import type { Food, LogEntry } from "../types.ts";
import { db } from "./db.ts";

/** `day` is null for "today", decided at the moment of saving. */
export async function addEntry(food: Food, amount: number, day: string | null): Promise<void> {
  const now = new Date();
  await db.entries.add({
    id: crypto.randomUUID(),
    date: day ?? localDay(now),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    foodRef: food.ref,
    name: food.name,
    brand: food.brand,
    amount,
    per100: { ...food.per100 },
  });
  // Ask the browser not to clear the data when space runs low. Not awaited:
  // the entry is saved whatever the answer is.
  if ((await db.entries.count()) === 1) void navigator.storage?.persist?.().catch(() => false);
}

export async function updateEntryAmount(id: string, amount: number): Promise<void> {
  await db.entries.update(id, { amount, updatedAt: new Date().toISOString() });
}

export async function deleteEntry(id: string): Promise<void> {
  await db.entries.delete(id);
}

/** Undoes a delete. */
export async function restoreEntry(entry: LogEntry): Promise<void> {
  await db.entries.put(entry);
}

/** The day's entries, newest first. `undefined` while loading. */
export function useDayEntries(day: string): LogEntry[] | undefined {
  return useLiveQuery(async () => {
    const entries = await db.entries.where("date").equals(day).toArray();
    return entries.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [day]);
}

/** `undefined` while loading, `null` if there is no such entry. */
export function useEntry(id: string): LogEntry | null | undefined {
  return useLiveQuery(async () => (await db.entries.get(id)) ?? null, [id]);
}

/** What has been logged before. `undefined` while loading. */
export function useFoodUsage(): UsageMap | undefined {
  return useLiveQuery(async () => summarizeUsage(await db.entries.toArray()));
}
