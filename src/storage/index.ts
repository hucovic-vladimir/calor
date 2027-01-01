/**
 * The only way the app reads or writes user data. Nothing outside this folder
 * may import Dexie, so that sync can be added here later.
 */
import { useLiveQuery } from "dexie-react-hooks";
import { mergeBackup, type BackupData, type ImportMode } from "../backup.ts";
import { addDays, localDay, localTime } from "../dates.ts";
import type { FoodTable } from "../foods/nutridatabaze.ts";
import { summarizeUsage, type UsageMap } from "../foods/usage.ts";
import { firstNeededDay } from "../goals/measure.ts";
import { changeSchedule, currentSchedule } from "../habits/habits.ts";
import type {
  Food,
  GoalPlan,
  Goals,
  Habit,
  HabitCheck,
  LogEntry,
  Place,
  UserFood,
  WeighIn,
  Workout,
  WorkoutPlan,
} from "../types.ts";
import { finished } from "../workouts/log.ts";
import { isDayComplete, plannedDay, trainingDays } from "../workouts/week.ts";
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
    unit: food.unit,
  });
  if ((await db.entries.count()) === 1) requestPersistence();
}

/** Asks the browser not to clear the data when space runs low. The data is saved whatever the answer is. */
function requestPersistence(): void {
  void navigator.storage?.persist?.().catch(() => false);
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

/** All entries from one day to another, both included. `undefined` while loading. */
export function useEntriesBetween(from: string, to: string): LogEntry[] | undefined {
  return useLiveQuery(() => db.entries.where("date").between(from, to, true, true).toArray(), [from, to]);
}

/** `undefined` while loading, `null` if there is no such entry. */
export function useEntry(id: string): LogEntry | null | undefined {
  return useLiveQuery(async () => (await db.entries.get(id)) ?? null, [id]);
}

/** What has been logged before. `undefined` while loading. */
export function useFoodUsage(): UsageMap | undefined {
  return useLiveQuery(async () => summarizeUsage(await db.entries.toArray()));
}

export type UserFoodInput = Pick<UserFood, "name" | "brand" | "per100" | "unit" | "portions">;

/** Returns the new food's id. */
export async function addUserFood(input: UserFoodInput, origin: Pick<UserFood, "code" | "source">): Promise<string> {
  const id = crypto.randomUUID();
  await db.userFoods.add({ ...input, ...origin, id, updatedAt: new Date().toISOString() });
  return id;
}

/** Affects future entries only: past ones keep their own copy of the values. */
export async function updateUserFood(id: string, input: UserFoodInput): Promise<void> {
  await db.userFoods.update(id, { ...input, updatedAt: new Date().toISOString() });
}

export async function deleteUserFood(id: string): Promise<void> {
  await db.userFoods.delete(id);
}

/** Undoes a delete. */
export async function restoreUserFood(food: UserFood): Promise<void> {
  await db.userFoods.put(food);
}

/** `undefined` while loading. */
export function useUserFoods(): UserFood[] | undefined {
  return useLiveQuery(async () => {
    const foods = await db.userFoods.toArray();
    return foods.sort((a, b) => a.name.localeCompare(b.name, "cs"));
  });
}

/** Never part of an export, because its terms forbid passing it on. */
export async function saveFoodTable(table: FoodTable | null): Promise<void> {
  await db.settings.put({ key: "nutridatabaze", value: table });
  if (table) requestPersistence();
}

/** `undefined` while loading, `null` if the user hasn't added it. */
export function useFoodTable(): FoodTable | null | undefined {
  return useLiveQuery(async () => ((await db.settings.get("nutridatabaze"))?.value as FoodTable | null | undefined) ?? null);
}

const NO_GOALS: Goals = { kcal: null, protein: null, carbs: null, fat: null };

async function readGoals(): Promise<Goals> {
  return ((await db.settings.get("goals"))?.value as Goals | undefined) ?? NO_GOALS;
}

async function readGoalPlan(): Promise<GoalPlan | null> {
  return ((await db.settings.get("goalPlan"))?.value as GoalPlan | null | undefined) ?? null;
}

async function readWorkoutPlan(): Promise<WorkoutPlan | null> {
  return ((await db.settings.get("workoutPlan"))?.value as WorkoutPlan | null | undefined) ?? null;
}

const BACKUP_TABLES = [
  db.entries,
  db.userFoods,
  db.settings,
  db.weights,
  db.habits,
  db.habitChecks,
  db.places,
  db.workouts,
];

async function readBackupData(): Promise<BackupData> {
  const [entries, userFoods, goals, goalPlan, weights, habits, habitChecks, places, workoutPlan, workouts] = await Promise.all([
    db.entries.toArray(),
    db.userFoods.toArray(),
    readGoals(),
    readGoalPlan(),
    db.weights.toArray(),
    db.habits.toArray(),
    db.habitChecks.toArray(),
    db.places.toArray(),
    readWorkoutPlan(),
    db.workouts.toArray(),
  ]);
  return { entries, userFoods, goals, goalPlan, weights, habits, habitChecks, places, workoutPlan, workouts };
}

/** Everything an export contains. `undefined` while loading. */
export function useBackupData(): BackupData | undefined {
  return useLiveQuery(() => db.transaction("r", BACKUP_TABLES, readBackupData));
}

/** All or nothing: if any part fails, the whole transaction is rolled back. */
export async function importData(incoming: BackupData, mode: ImportMode): Promise<void> {
  await db.transaction("rw", BACKUP_TABLES, async () => {
    const next = mode === "merge" ? mergeBackup(await readBackupData(), incoming) : incoming;
    if (mode === "replace") {
      await db.entries.clear();
      await db.userFoods.clear();
      await db.weights.clear();
      await db.habits.clear();
      await db.habitChecks.clear();
      await db.places.clear();
      await db.workouts.clear();
    }
    await db.entries.bulkPut(next.entries);
    await db.userFoods.bulkPut(next.userFoods);
    await db.weights.bulkPut(next.weights);
    await db.habits.bulkPut(next.habits);
    await db.habitChecks.bulkPut(next.habitChecks);
    await db.places.bulkPut(next.places);
    await db.workouts.bulkPut(next.workouts);
    await db.settings.put({ key: "goals", value: next.goals });
    await db.settings.put({ key: "goalPlan", value: next.goalPlan });
    await db.settings.put({ key: "workoutPlan", value: next.workoutPlan });
  });
  requestPersistence();
}

export async function saveLastExport(date: Date): Promise<void> {
  await db.settings.put({ key: "lastExport", value: date.toISOString() });
}

/** `undefined` while loading, `null` if nothing was ever exported from this device. */
export function useLastExport(): Date | null | undefined {
  return useLiveQuery(async () => {
    const value = (await db.settings.get("lastExport"))?.value;
    return typeof value === "string" ? new Date(value) : null;
  });
}

export async function dismissInstallNote(): Promise<void> {
  await db.settings.put({ key: "installNoteDismissed", value: true });
}

/** `undefined` while loading. */
export function useInstallNoteDismissed(): boolean | undefined {
  return useLiveQuery(async () => (await db.settings.get("installNoteDismissed"))?.value === true);
}

export async function saveGoal(key: keyof Goals, value: number | null): Promise<void> {
  await db.transaction("rw", db.settings, async () => {
    await db.settings.put({ key: "goals", value: { ...(await readGoals()), [key]: value } });
  });
}

/** `undefined` while loading. */
export function useGoals(): Goals | undefined {
  return useLiveQuery(readGoals);
}

/** Replaces the goals, together with what they were calculated from. `weighedKg` is saved as the weigh-in for the start day. */
export async function saveGoalPlan(plan: GoalPlan | null, goals: Goals, weighedKg?: number): Promise<void> {
  await db.transaction("rw", db.settings, db.weights, async () => {
    if (plan && weighedKg !== undefined) await saveWeighIn(plan.startDay, weighedKg);
    await db.settings.put({ key: "goals", value: goals });
    await db.settings.put({ key: "goalPlan", value: plan });
  });
}

export type GoalRecords = {
  /** `null` if the goals were never calculated. */
  plan: GoalPlan | null;
  /** Oldest first. */
  weighIns: WeighIn[];
  /** Only those that are needed to check the plan. */
  entries: LogEntry[];
};

/** Read together, so that they always belong to each other. `undefined` while loading. */
export function useGoalRecords(today: string): GoalRecords | undefined {
  return useLiveQuery(
    () =>
      db.transaction("r", db.settings, db.weights, db.entries, async () => {
        const plan = await readGoalPlan();
        const weighIns = await db.weights.orderBy("date").toArray();
        if (!plan) return { plan, weighIns, entries: [] };
        const [from, to] = [firstNeededDay(plan, today), addDays(today, -1)];
        const entries = from > to ? [] : await db.entries.where("date").between(from, to, true, true).toArray();
        return { plan, weighIns, entries };
      }),
    [today],
  );
}

/** Hides the note about a passed target date. A later plan has another date, so it gets its own note. */
export async function dismissPlanEnd(targetDay: string): Promise<void> {
  await db.settings.put({ key: "dismissedPlanEnd", value: targetDay });
}

/** The dismissed target date. `undefined` while loading, `null` if there is none. */
export function useDismissedPlanEnd(): string | null | undefined {
  return useLiveQuery(async () => ((await db.settings.get("dismissedPlanEnd"))?.value as string | undefined) ?? null);
}

/** "Not now" for corrected goals. */
export async function dismissCorrection(day: string): Promise<void> {
  await db.settings.put({ key: "dismissedCorrection", value: day });
}

/** The day corrected goals were last turned down. `undefined` while loading, `null` if they never were. */
export function useDismissedCorrection(): string | null | undefined {
  return useLiveQuery(async () => ((await db.settings.get("dismissedCorrection"))?.value as string | undefined) ?? null);
}

/** Replaces the day's weight if there is one. */
export async function saveWeighIn(date: string, weightKg: number): Promise<void> {
  await db.weights.put({ date, weightKg, updatedAt: new Date().toISOString() });
}

export async function deleteWeighIn(date: string): Promise<void> {
  await db.weights.delete(date);
}

/** Undoes a delete. */
export async function restoreWeighIn(weighIn: WeighIn): Promise<void> {
  await db.weights.put(weighIn);
}

export type HabitRecords = { habits: Habit[]; checks: HabitCheck[] };

/** Read together, so that they always belong to each other. `undefined` while loading. */
export function useHabitRecords(): HabitRecords | undefined {
  return useLiveQuery(() =>
    db.transaction("r", db.habits, db.habitChecks, async () => {
      const [habits, checks] = await Promise.all([db.habits.toArray(), db.habitChecks.toArray()]);
      return { habits, checks };
    }),
  );
}

export type HabitInput = Pick<Habit, "name" | "schedule" | "reminders" | "follows">;

export async function addHabit(input: HabitInput): Promise<void> {
  const now = new Date().toISOString();
  await db.habits.add({ ...input, id: crypto.randomUUID(), createdAt: now, updatedAt: now });
  if ((await db.habits.count()) === 1) requestPersistence();
}

export async function updateHabit(id: string, input: HabitInput): Promise<void> {
  // `undefined` takes the link to the workout plan away.
  await db.habits.update(id, { ...input, follows: input.follows, updatedAt: new Date().toISOString() });
}

/** Deletes its history too, and returns that for undoing it. */
export async function deleteHabit(id: string): Promise<HabitCheck[]> {
  return db.transaction("rw", db.habits, db.habitChecks, async () => {
    const checks = db.habitChecks.where("[habitId+date]").between([id, ""], [id, "\uffff"]);
    const deleted = await checks.toArray();
    await checks.delete();
    await db.habits.delete(id);
    return deleted;
  });
}

/** Undoes a delete. */
export async function restoreHabit(habit: Habit, checks: HabitCheck[]): Promise<void> {
  await db.transaction("rw", db.habits, db.habitChecks, async () => {
    await db.habits.put(habit);
    await db.habitChecks.bulkPut(checks);
  });
}

/** Marks a habit as done on a day. The time is only known if that day is today. */
export async function checkHabit(habitId: string, day: string): Promise<void> {
  const now = new Date();
  const time = day === localDay(now) ? localTime(now) : null;
  await db.habitChecks.put({ habitId, date: day, time, updatedAt: now.toISOString() });
}

export async function uncheckHabit({ habitId, date }: HabitCheck): Promise<void> {
  await db.habitChecks.delete([habitId, date]);
}

/** Undoes unchecking. */
export async function restoreHabitCheck(check: HabitCheck): Promise<void> {
  await db.habitChecks.put(check);
}

/** The id the reminder server knows this device by. Not part of an export, because it only fits this device. */
export async function saveReminderDevice(id: string | null): Promise<void> {
  await db.settings.put({ key: "reminderDevice", value: id });
}

/** `undefined` while loading, `null` if reminders are off. */
export function useReminderDevice(): string | null | undefined {
  return useLiveQuery(async () => ((await db.settings.get("reminderDevice"))?.value as string | null | undefined) ?? null);
}

export async function dismissReminderCard(): Promise<void> {
  await db.settings.put({ key: "reminderCardDismissed", value: true });
}

/** `undefined` while loading. */
export function useReminderCardDismissed(): boolean | undefined {
  return useLiveQuery(async () => (await db.settings.get("reminderCardDismissed"))?.value === true);
}

export type WorkoutRecords = {
  /** Oldest first. */
  places: Place[];
  /** `null` if there is none yet. */
  plan: WorkoutPlan | null;
  /** Newest first. */
  workouts: Workout[];
};

/** Read together, so that they always belong to each other. `undefined` while loading. */
export function useWorkoutRecords(): WorkoutRecords | undefined {
  return useLiveQuery(() =>
    db.transaction("r", db.settings, db.places, db.workouts, async () => {
      const [places, plan, workouts] = await Promise.all([db.places.toArray(), readWorkoutPlan(), db.workouts.toArray()]);
      places.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
      workouts.sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
      return { places, plan, workouts };
    }),
  );
}

/** Habits that follow the plan get its days from today on. Without a plan, they become normal habits. */
export async function saveWorkoutPlan(plan: WorkoutPlan | null): Promise<void> {
  const now = new Date();
  await db.transaction("rw", db.settings, db.habits, async () => {
    await db.settings.put({ key: "workoutPlan", value: plan && { ...plan, updatedAt: now.toISOString() } });
    await db.habits
      .filter(({ follows }) => follows === "workouts")
      .modify((habit) => {
        if (plan) {
          const rules = { time: currentSchedule(habit).time, weekdays: trainingDays(plan) };
          const schedule = changeSchedule(habit.schedule, localDay(now), rules);
          if (JSON.stringify(schedule) === JSON.stringify(habit.schedule)) return;
          habit.schedule = schedule;
        } else {
          delete habit.follows;
        }
        habit.updatedAt = now.toISOString();
      });
  });
  requestPersistence();
}

export async function savePlace(place: Place): Promise<void> {
  await db.places.put({ ...place, updatedAt: new Date().toISOString() });
}

export async function deletePlace(id: string): Promise<void> {
  await db.places.delete(id);
}

export async function addWorkout(workout: Workout): Promise<void> {
  await db.workouts.add(workout);
}

/** Changes what is saved, not what is on screen, so that two quick taps don't undo each other. */
export async function changeWorkout(id: string, change: (workout: Workout) => Workout): Promise<void> {
  await db.transaction("rw", db.workouts, async () => {
    const workout = await db.workouts.get(id);
    if (workout) await db.workouts.put({ ...change(workout), updatedAt: new Date().toISOString() });
  });
}

/** Habits that were checked off or unchecked because of a workout. */
export type HabitChanges = { added: HabitCheck[]; removed: HabitCheck[] };
const NO_CHANGES: HabitChanges = { added: [], removed: [] };

const WORKOUT_TABLES = [db.settings, db.workouts, db.habits, db.habitChecks];

/** Also checks off the habit that follows the plan, once everything for that day is done. */
export async function finishWorkout(id: string): Promise<HabitChanges> {
  const now = new Date();
  return db.transaction("rw", WORKOUT_TABLES, async () => {
    const workout = await db.workouts.get(id);
    if (!workout) return NO_CHANGES;
    await db.workouts.put({ ...finished(workout, now), updatedAt: now.toISOString() });
    return updateFollowers(workout);
  });
}

/** For a workout that is over already, such as cardio. */
export async function saveFinishedWorkout(workout: Workout): Promise<HabitChanges> {
  return db.transaction("rw", WORKOUT_TABLES, async () => {
    await db.workouts.put(workout);
    return updateFollowers(workout);
  });
}

/** Undoes `saveFinishedWorkout`. A habit that was checked off before stays checked. */
export async function undoFinishedWorkout({ id }: Workout, { added }: HabitChanges): Promise<void> {
  await db.transaction("rw", WORKOUT_TABLES, async () => {
    await db.workouts.delete(id);
    for (const check of added) await uncheckHabit(check);
  });
}

/** Deletes a workout, and unchecks its day if it isn't complete any more. */
export async function deleteWorkout(workout: Workout): Promise<HabitChanges> {
  return db.transaction("rw", WORKOUT_TABLES, async () => {
    await db.workouts.delete(workout.id);
    return updateFollowers(workout);
  });
}

/** Undoes finishing or deleting a workout, with what that changed. */
export async function restoreWorkout(workout: Workout, { added, removed }: HabitChanges): Promise<void> {
  await db.transaction("rw", WORKOUT_TABLES, async () => {
    await db.workouts.put(workout);
    await db.habitChecks.bulkPut(removed);
    for (const check of added) await uncheckHabit(check);
  });
}

/** Keeps the habits that follow the plan in step with the day this workout was planned for. */
async function updateFollowers(workout: Workout): Promise<HabitChanges> {
  const plan = await readWorkoutPlan();
  const day = plannedDay(workout);
  if (!plan || day === null) return NO_CHANGES;
  const isComplete = isDayComplete(plan, await db.workouts.toArray(), day);
  const changes: HabitChanges = { added: [], removed: [] };
  for (const { id } of await db.habits.filter(({ follows }) => follows === "workouts").toArray()) {
    const check = await db.habitChecks.get([id, day]);
    if (isComplete && !check) {
      await checkHabit(id, day);
      changes.added.push((await db.habitChecks.get([id, day]))!);
    }
    if (!isComplete && check && workout.finishedAt !== null) {
      await uncheckHabit(check);
      changes.removed.push(check);
    }
  }
  return changes;
}

/** "Not now" for recalculating the food goals with strength training. */
export async function dismissTrainingNote(): Promise<void> {
  await db.settings.put({ key: "trainingNoteDismissed", value: true });
}

/** `undefined` while loading. */
export function useTrainingNoteDismissed(): boolean | undefined {
  return useLiveQuery(async () => (await db.settings.get("trainingNoteDismissed"))?.value === true);
}
