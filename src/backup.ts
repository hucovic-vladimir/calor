import { isDay, isTime } from "./dates.ts";
import { KIND_LABELS, needsTarget } from "./goals/plan.ts";
import { checkKey } from "./habits/habits.ts";
import type {
  GoalPlan,
  Goals,
  Habit,
  HabitCheck,
  HabitReminders,
  HabitSchedule,
  LogEntry,
  Nutrients,
  Portion,
  Unit,
  UserFood,
  WeighIn,
} from "./types.ts";

/** Increase when older versions of the app couldn't read the file any more. Keep reading the older formats. */
const FORMAT_VERSION = 1;

export type BackupData = {
  entries: LogEntry[];
  userFoods: UserFood[];
  goals: Goals;
  goalPlan: GoalPlan | null;
  weights: WeighIn[];
  habits: Habit[];
  habitChecks: HabitCheck[];
};
export type Backup = BackupData & { exportedAt: string };
export type ImportMode = "merge" | "replace";

export function serializeBackup(data: BackupData, exportedAt: Date): string {
  const { entries, userFoods, goals, goalPlan, weights, habits, habitChecks } = data;
  const about = { app: "calor", formatVersion: FORMAT_VERSION, exportedAt: exportedAt.toISOString() };
  return JSON.stringify({ ...about, entries, userFoods, goals, goalPlan, weights, habits, habitChecks }, null, 1);
}

/** A problem with the chosen file. The message is shown to the user. */
export class BackupError extends Error {}

/**
 * Reads a whole export file, or throws a BackupError. Only known fields are
 * kept, so nothing unexpected from the file can reach the database.
 */
export function parseBackup(text: string): Backup {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new BackupError("This file isn't a Calor export.");
  }
  if (!isObject(file) || file.app !== "calor" || typeof file.formatVersion !== "number") {
    throw new BackupError("This file isn't a Calor export.");
  }
  if (file.formatVersion > FORMAT_VERSION) {
    throw new BackupError("This file comes from a newer version of Calor. Update the app, then try again.");
  }
  return {
    exportedAt: check(file.exportedAt, isTimestamp, "export date"),
    entries: readList(file.entries, "entry", readEntry, byId),
    userFoods: readList(file.userFoods, "food", readUserFood, byId),
    goals: readGoals(file.goals),
    // Older files don't have these.
    goalPlan: file.goalPlan == null ? null : readGoalPlan(file.goalPlan),
    weights: file.weights === undefined ? [] : readList(file.weights, "weight", readWeighIn, byDate),
    habits: file.habits === undefined ? [] : readList(file.habits, "habit", readHabit, byId),
    habitChecks: file.habitChecks === undefined ? [] : readList(file.habitChecks, "habit check", readHabitCheck, byHabitAndDate),
  };
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isTimestamp = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value));
const isDayText = (value: unknown): value is string => typeof value === "string" && isDay(value);
const isZeroOrMore = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
const isAboveZero = (value: unknown): value is number => isZeroOrMore(value) && value > 0;
const isZeroOrMoreOrNull = (value: unknown): value is number | null => value === null || isZeroOrMore(value);
const isAboveZeroOrNull = (value: unknown): value is number | null => value === null || isAboveZero(value);
const isUnitOrMissing = (value: unknown): value is Unit | undefined =>
  value === undefined || value === "g" || value === "ml";
const isPortion = (value: unknown): value is Portion =>
  isObject(value) && ["package", "piece", "serving"].includes(value.kind as string) && isAboveZero(value.amount);
const isPortionsOrMissing = (value: unknown): value is Portion[] | undefined =>
  value === undefined || (Array.isArray(value) && value.every(isPortion));
const isSource = (value: unknown): value is UserFood["source"] => value === "manual" || value === "off";

function check<T>(value: unknown, isValid: (value: unknown) => value is T, what: string): T {
  if (!isValid(value)) throw new BackupError(`This file is damaged (${what}), so nothing was imported.`);
  return value;
}

const byId = (item: { id: string }): string => item.id;
const byDate = (item: { date: string }): string => item.date;
const byHabitAndDate = (item: HabitCheck): string => checkKey(item.habitId, item.date);

function readList<T>(
  value: unknown,
  kind: string,
  read: (item: Record<string, unknown>, where: string) => T,
  keyOf: (item: T) => string,
): T[] {
  const list = check(value, Array.isArray, `${kind} list`) as unknown[];
  const keys = new Set<string>();
  return list.map((item, index) => {
    const where = `${kind} ${index + 1}`;
    const result = read(check(item, isObject, where), where);
    if (keys.has(keyOf(result))) throw new BackupError(`This file is damaged (${where} is repeated), so nothing was imported.`);
    keys.add(keyOf(result));
    return result;
  });
}

function readEntry(item: Record<string, unknown>, where: string): LogEntry {
  return {
    id: check(item.id, isText, `${where}, id`),
    date: check(item.date, isDayText, `${where}, date`),
    createdAt: check(item.createdAt, isTimestamp, `${where}, time added`),
    updatedAt: check(item.updatedAt, isTimestamp, `${where}, time changed`),
    foodRef: check(item.foodRef, isText, `${where}, food`),
    name: check(item.name, isText, `${where}, name`),
    brand: check(item.brand, isTextOrNull, `${where}, brand`),
    amount: check(item.amount, isAboveZero, `${where}, amount`),
    unit: check(item.unit, isUnitOrMissing, `${where}, unit`),
    per100: readNutrients(item.per100, where),
  };
}

function readUserFood(item: Record<string, unknown>, where: string): UserFood {
  return {
    id: check(item.id, isText, `${where}, id`),
    code: check(item.code, isTextOrNull, `${where}, barcode`),
    name: check(item.name, isText, `${where}, name`),
    brand: check(item.brand, isTextOrNull, `${where}, brand`),
    per100: readNutrients(item.per100, where),
    unit: check(item.unit, isUnitOrMissing, `${where}, unit`),
    portions: check(item.portions, isPortionsOrMissing, `${where}, sizes`)?.map(({ kind, amount }) => ({ kind, amount })),
    source: check(item.source, isSource, `${where}, source`),
    updatedAt: check(item.updatedAt, isTimestamp, `${where}, time changed`),
  };
}

function readWeighIn(item: Record<string, unknown>, where: string): WeighIn {
  return {
    date: check(item.date, isDayText, `${where}, date`),
    weightKg: check(item.weightKg, isAboveZero, `${where}, kg`),
    updatedAt: check(item.updatedAt, isTimestamp, `${where}, time changed`),
  };
}

const isTimeOrNull = (value: unknown): value is string | null =>
  value === null || (typeof value === "string" && isTime(value));
const isWeekdays = (value: unknown): value is number[] =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every((day, index) => Number.isInteger(day) && day >= 1 && day <= 7 && (index === 0 || day > value[index - 1]));
/** Also keeps a damaged file from asking for thousands of reminders. */
const isMinutesOrNull = (value: unknown): value is number | null =>
  value === null || (Number.isInteger(value) && (value as number) >= 5 && (value as number) <= 24 * 60);
const isCountOrNull = (value: unknown): value is number | null =>
  value === null || (Number.isInteger(value) && (value as number) >= 1);

function readHabit(item: Record<string, unknown>, where: string): Habit {
  const schedule = readList(item.schedule, `${where}, schedule`, readSchedule, ({ from }) => from);
  if (schedule.length === 0) throw new BackupError(`This file is damaged (${where}, schedule), so nothing was imported.`);
  return {
    id: check(item.id, isText, `${where}, id`),
    name: check(item.name, isText, `${where}, name`),
    schedule: schedule.sort((a, b) => (a.from < b.from ? -1 : 1)),
    reminders: readReminders(item.reminders, where),
    createdAt: check(item.createdAt, isTimestamp, `${where}, time added`),
    updatedAt: check(item.updatedAt, isTimestamp, `${where}, time changed`),
  };
}

function readSchedule(item: Record<string, unknown>, where: string): HabitSchedule {
  return {
    from: check(item.from, isDayText, `${where}, start`),
    time: check(item.time, isTimeOrNull, `${where}, time`),
    weekdays: [...check(item.weekdays, isWeekdays, `${where}, days`)],
  };
}

function readReminders(value: unknown, where: string): HabitReminders {
  const reminders = check(value, isObject, `${where}, reminders`);
  return {
    beforeMinutes: check(reminders.beforeMinutes, isMinutesOrNull, `${where}, reminder before`),
    atTime: check(reminders.atTime, isBoolean, `${where}, reminder at the time`),
    repeatMinutes: check(reminders.repeatMinutes, isMinutesOrNull, `${where}, repeated reminder`),
    maxRepeats: check(reminders.maxRepeats, isCountOrNull, `${where}, number of reminders`),
  };
}

function readHabitCheck(item: Record<string, unknown>, where: string): HabitCheck {
  return {
    habitId: check(item.habitId, isText, `${where}, habit`),
    date: check(item.date, isDayText, `${where}, date`),
    time: check(item.time, isTimeOrNull, `${where}, time`),
    updatedAt: check(item.updatedAt, isTimestamp, `${where}, time changed`),
  };
}

function readNutrients(value: unknown, where: string): Nutrients {
  const nutrients = check(value, isObject, `${where}, nutrients`);
  return {
    kcal: check(nutrients.kcal, isZeroOrMore, `${where}, kcal`),
    protein: check(nutrients.protein, isZeroOrMoreOrNull, `${where}, protein`),
    carbs: check(nutrients.carbs, isZeroOrMoreOrNull, `${where}, carbs`),
    fat: check(nutrients.fat, isZeroOrMoreOrNull, `${where}, fat`),
  };
}

function readGoals(value: unknown): Goals {
  const goals = check(value, isObject, "goals");
  return {
    kcal: check(goals.kcal, isAboveZeroOrNull, "kcal goal"),
    protein: check(goals.protein, isAboveZeroOrNull, "protein goal"),
    carbs: check(goals.carbs, isAboveZeroOrNull, "carbs goal"),
    fat: check(goals.fat, isAboveZeroOrNull, "fat goal"),
  };
}

const isKind = (value: unknown): value is GoalPlan["kind"] => typeof value === "string" && Object.hasOwn(KIND_LABELS, value);
const isSex = (value: unknown): value is GoalPlan["sex"] => value === "female" || value === "male";
const isDayOrMissing = (value: unknown): value is string | undefined => value === undefined || isDayText(value);
const isAboveZeroOrMissing = (value: unknown): value is number | undefined => value === undefined || isAboveZero(value);
const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";

function readGoalPlan(value: unknown): GoalPlan {
  const plan = check(value, isObject, "goal plan");
  const kind = check(plan.kind, isKind, "goal plan, goal");
  const target = needsTarget(kind) ? check(plan.target, isObject, "goal plan, target") : null;
  return {
    kind,
    sex: check(plan.sex, isSex, "goal plan, sex"),
    age: check(plan.age, isAboveZero, "goal plan, age"),
    heightCm: check(plan.heightCm, isAboveZero, "goal plan, height"),
    weightKg: check(plan.weightKg, isAboveZero, "goal plan, weight"),
    activity: check(plan.activity, isAboveZero, "goal plan, activity"),
    strengthTraining: check(plan.strengthTraining, isBoolean, "goal plan, strength training"),
    startDay: check(plan.startDay, isDayText, "goal plan, start"),
    since: check(plan.since, isDayOrMissing, "goal plan, first day"),
    chosenActivity: check(plan.chosenActivity, isAboveZeroOrMissing, "goal plan, chosen activity"),
    target: target && {
      weightKg: check(target.weightKg, isAboveZero, "goal plan, target weight"),
      day: check(target.day, isDayText, "goal plan, target date"),
    },
  };
}

/**
 * Combines a backup with what's on the device, matching by id, or by day for
 * weights and done habits. When both have an item, the one changed last wins. Goals set on the device are kept.
 */
export function mergeBackup(current: BackupData, incoming: BackupData): BackupData {
  const hasGoals = Object.values(current.goals).some((goal) => goal !== null);
  return {
    entries: mergeNewest(current.entries, incoming.entries, byId),
    userFoods: mergeNewest(current.userFoods, incoming.userFoods, byId),
    weights: mergeNewest(current.weights, incoming.weights, byDate),
    habits: mergeNewest(current.habits, incoming.habits, byId),
    habitChecks: mergeNewest(current.habitChecks, incoming.habitChecks, byHabitAndDate),
    goals: {
      kcal: current.goals.kcal ?? incoming.goals.kcal,
      protein: current.goals.protein ?? incoming.goals.protein,
      carbs: current.goals.carbs ?? incoming.goals.carbs,
      fat: current.goals.fat ?? incoming.goals.fat,
    },
    // A plan only makes sense with the goals that came from it.
    goalPlan: current.goalPlan ?? (hasGoals ? null : incoming.goalPlan),
  };
}

function mergeNewest<T extends { updatedAt: string }>(current: T[], incoming: T[], keyOf: (item: T) => string): T[] {
  const merged = new Map(current.map((item) => [keyOf(item), item]));
  for (const item of incoming) {
    const existing = merged.get(keyOf(item));
    if (!existing || Date.parse(item.updatedAt) > Date.parse(existing.updatedAt)) merged.set(keyOf(item), item);
  }
  return [...merged.values()];
}
