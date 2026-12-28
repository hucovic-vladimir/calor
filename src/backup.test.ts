import { describe, expect, it } from "vitest";
import { BackupError, mergeBackup, parseBackup, serializeBackup, type BackupData } from "./backup.ts";
import type { GoalPlan, LogEntry, UserFood, WeighIn } from "./types.ts";

const per100 = { kcal: 250, protein: 9, carbs: null, fat: 0 };
const entry = (id: string, updatedAt = "2026-12-24T10:00:00.000Z", amount = 40): LogEntry => ({
  id,
  date: "2026-12-24",
  createdAt: "2026-12-24T10:00:00.000Z",
  updatedAt,
  foodRef: "off:8590000000001",
  name: "Rohlík",
  brand: null,
  amount,
  per100,
});
const food: UserFood = {
  id: "f1",
  code: null,
  name: "Guláš",
  brand: "Doma",
  per100,
  source: "manual",
  updatedAt: "2026-12-24T10:00:00.000Z",
};
const data: BackupData = {
  entries: [entry("a"), entry("b")],
  userFoods: [food],
  goals: { kcal: 2000, protein: null, carbs: null, fat: null },
  goalPlan: null,
  weights: [],
};
const weighIn = (date: string, weightKg: number, updatedAt: string): WeighIn => ({ date, weightKg, updatedAt });
const goalPlan: GoalPlan = {
  kind: "lose",
  sex: "female",
  age: 41,
  heightCm: 167,
  weightKg: 70.5,
  activity: 1.6,
  strengthTraining: false,
  startDay: "2026-12-24",
  target: { weightKg: 65, day: "2027-05-14" },
};
const exported = () => JSON.parse(serializeBackup(data, new Date("2026-12-25T08:00:00Z")));

describe("export and import", () => {
  it("brings back exactly what was exported", () => {
    expect(parseBackup(JSON.stringify(exported()))).toEqual({ ...data, exportedAt: "2026-12-25T08:00:00.000Z" });
  });

  it("keeps units and sizes, and reads files from before they existed", () => {
    const portions = [{ kind: "package" as const, amount: 500 }];
    const withUnits: BackupData = {
      ...data,
      entries: [{ ...entry("a"), unit: "ml" }],
      userFoods: [{ ...food, unit: "ml", portions }],
    };
    expect(parseBackup(serializeBackup(withUnits, new Date()))).toMatchObject(withUnits);
    const file = exported();
    file.userFoods[0].portions = [{ kind: "package", amount: 0 }];
    expect(() => parseBackup(JSON.stringify(file))).toThrow("food 1, sizes");
    file.userFoods[0].portions = [];
    file.entries[1].unit = "oz";
    expect(() => parseBackup(JSON.stringify(file))).toThrow("entry 2, unit");
  });

  it("keeps the goal plan, and reads files from before it existed", () => {
    const text = serializeBackup({ ...data, goalPlan }, new Date());
    expect(parseBackup(text).goalPlan).toEqual(goalPlan);
    const maintain: GoalPlan = { ...goalPlan, kind: "maintain", target: null };
    expect(parseBackup(serializeBackup({ ...data, goalPlan: maintain }, new Date())).goalPlan).toEqual(maintain);
    const { goalPlan: _, ...old } = exported();
    expect(parseBackup(JSON.stringify(old)).goalPlan).toBeNull();
    for (const damage of [{ kind: "bulk" }, { sex: "x" }, { age: "41" }, { target: null }, { target: { weightKg: 65, day: "soon" } }]) {
      const file = { ...JSON.parse(text), goalPlan: { ...goalPlan, ...damage } };
      expect(() => parseBackup(JSON.stringify(file)), JSON.stringify(damage)).toThrow("goal plan");
    }
  });

  it("keeps weigh-ins and measured plans, and reads files from before they existed", () => {
    const weights = [weighIn("2026-12-24", 70.5, "2026-12-24T07:00:00Z"), weighIn("2026-12-26", 70.1, "2026-12-26T07:00:00Z")];
    const measured: GoalPlan = { ...goalPlan, activity: 1.473, since: "2026-11-20", chosenActivity: 1.6 };
    const text = serializeBackup({ ...data, goalPlan: measured, weights }, new Date());
    expect(parseBackup(text)).toMatchObject({ goalPlan: measured, weights });
    const { weights: _, ...old } = exported();
    expect(parseBackup(JSON.stringify(old)).weights).toEqual([]);
    const damaged = (change: object) => JSON.stringify({ ...JSON.parse(text), ...change });
    expect(() => parseBackup(damaged({ weights: [{ ...weights[0], weightKg: -1 }] }))).toThrow("weight 1, kg");
    expect(() => parseBackup(damaged({ weights: [{ ...weights[0], date: "yesterday" }] }))).toThrow("weight 1, date");
    expect(() => parseBackup(damaged({ weights: [weights[0], weights[0]] }))).toThrow("weight 2 is repeated");
    expect(() => parseBackup(damaged({ weights: null }))).toThrow("weight list");
    expect(() => parseBackup(damaged({ goalPlan: { ...measured, since: 5 } }))).toThrow("goal plan, first day");
  });

  it("refuses files that aren't exports", () => {
    for (const text of ["", "hello", "[]", "null", "{}", '{"app":"other","formatVersion":1}']) {
      expect(() => parseBackup(text), text).toThrow("isn't a Calor export");
    }
  });

  it("refuses a file from a newer version", () => {
    expect(() => parseBackup(JSON.stringify({ ...exported(), formatVersion: 2 }))).toThrow("newer version");
  });

  it("refuses the whole file when any part is wrong, and says which", () => {
    const damage: [string, (file: any) => void][] = [
      ["entry 2, amount", (file) => (file.entries[1].amount = "40")],
      ["entry 1, amount", (file) => (file.entries[0].amount = 0)],
      ["entry 1, date", (file) => (file.entries[0].date = "2026-02-30")],
      ["entry 1, name", (file) => delete file.entries[0].name],
      ["entry 1, kcal", (file) => (file.entries[0].per100.kcal = null)],
      ["entry 1, carbs", (file) => delete file.entries[0].per100.carbs],
      ["entry 2 is repeated", (file) => (file.entries[1].id = "a")],
      ["entry 1", (file) => (file.entries[0] = null)],
      ["entry list", (file) => delete file.entries],
      ["food 1, source", (file) => (file.userFoods[0].source = "web")],
      ["food 1, protein", (file) => (file.userFoods[0].per100.protein = -1)],
      ["kcal goal", (file) => (file.goals.kcal = -5)],
      ["goals", (file) => (file.goals = null)],
      ["export date", (file) => (file.exportedAt = "yesterday")],
    ];
    for (const [where, change] of damage) {
      const file = exported();
      change(file);
      const read = () => parseBackup(JSON.stringify(file));
      expect(read, where).toThrow(BackupError);
      expect(read, where).toThrow(`(${where})`);
    }
  });

  it("drops fields it doesn't know", () => {
    const file = exported();
    file.entries[0].extra = "x";
    expect(parseBackup(JSON.stringify(file)).entries[0]).toEqual(entry("a"));
  });
});

describe("mergeBackup", () => {
  it("adds new items and keeps whichever copy changed last", () => {
    const current = { ...data, entries: [entry("a", "2026-12-24T12:00:00Z", 1), entry("b", "2026-12-24T12:00:00Z", 2)] };
    const incoming = {
      ...data,
      entries: [entry("a", "2026-12-24T11:00:00Z", 10), entry("b", "2026-12-24T13:00:00Z", 20), entry("c")],
    };
    expect(mergeBackup(current, incoming).entries.map((item) => [item.id, item.amount])).toEqual([
      ["a", 1],
      ["b", 20],
      ["c", 40],
    ]);
  });

  it("keeps the newer weight for each day", () => {
    const current = [weighIn("2026-12-24", 70, "2026-12-24T07:00:00Z"), weighIn("2026-12-25", 71, "2026-12-26T07:00:00Z")];
    const incoming = [weighIn("2026-12-24", 72, "2026-12-24T09:00:00Z"), weighIn("2026-12-25", 73, "2026-12-25T07:00:00Z")];
    const more = weighIn("2026-12-20", 74, "2026-12-20T07:00:00Z");
    const { weights } = mergeBackup({ ...data, weights: current }, { ...data, weights: [...incoming, more] });
    expect(weights.map((item) => item.weightKg)).toEqual([72, 71, 74]);
  });

  it("only takes over a goal plan together with its goals", () => {
    const none = { kcal: null, protein: null, carbs: null, fat: null };
    const other: GoalPlan = { ...goalPlan, kind: "maintain", target: null };
    const incoming = { ...data, goalPlan };
    expect(mergeBackup({ ...data, goals: none }, incoming).goalPlan).toEqual(goalPlan);
    expect(mergeBackup(data, incoming).goalPlan).toBeNull();
    expect(mergeBackup({ ...data, goalPlan: other }, incoming).goalPlan).toEqual(other);
  });

  it("keeps goals set on the device and fills in the others", () => {
    const current = { ...data, goals: { kcal: 1800, protein: null, carbs: null, fat: null } };
    const incoming = { ...data, goals: { kcal: 2500, protein: 120, carbs: null, fat: null } };
    expect(mergeBackup(current, incoming).goals).toEqual({ kcal: 1800, protein: 120, carbs: null, fat: null });
  });
});
