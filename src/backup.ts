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
  LoggedExercise,
  Nutrients,
  Place,
  PlanAnswers,
  PlannedExercise,
  PlannedWorkout,
  Portion,
  Unit,
  UserFood,
  WeighIn,
  Workout,
  WorkoutPlan,
  Zone,
} from "./types.ts";
import { AGE, MAX_HEART_RATE } from "./workouts/cardio.ts";
import { GOAL_LABELS } from "./workouts/plan.ts";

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
  places: Place[];
  workoutPlan: WorkoutPlan | null;
  workouts: Workout[];
};
export type Backup = BackupData & { exportedAt: string };
export type ImportMode = "merge" | "replace";

export function serializeBackup(data: BackupData, exportedAt: Date): string {
  const { entries, userFoods, goals, goalPlan, weights, habits, habitChecks, places, workoutPlan, workouts } = data;
  const about = { app: "calor", formatVersion: FORMAT_VERSION, exportedAt: exportedAt.toISOString() };
  const content: BackupData = { entries, userFoods, goals, goalPlan, weights, habits, habitChecks, places, workoutPlan, workouts };
  return JSON.stringify({ ...about, ...content }, null, 1);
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
    places: file.places === undefined ? [] : readList(file.places, "place", readPlace, byId),
    workoutPlan: file.workoutPlan == null ? null : readWorkoutPlan(file.workoutPlan),
    workouts: file.workouts === undefined ? [] : readList(file.workouts, "workout", readWorkout, byId),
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
const isFollowsOrMissing = (value: unknown): value is "workouts" | undefined => value === undefined || value === "workouts";
const isCountOrNull = (value: unknown): value is number | null =>
  value === null || (Number.isInteger(value) && (value as number) >= 1);

function readHabit(item: Record<string, unknown>, where: string): Habit {
  const schedule = readList(item.schedule, `${where}, schedule`, readSchedule, ({ from }) => from);
  if (schedule.length === 0) throw new BackupError(`This file is damaged (${where}, schedule), so nothing was imported.`);
  return {
    id: check(item.id, isText, `${where}, id`),
    name: check(item.name, isText, `${where}, name`),
    ...(check(item.follows, isFollowsOrMissing, `${where}, plan`) && { follows: "workouts" }),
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

const isWholeIn =
  (min: number, max: number) =>
  (value: unknown): value is number =>
    Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
const isWeekday = isWholeIn(1, 7);
const isZone = (value: unknown): value is Zone => isWholeIn(1, 5)(value);
const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(isText);
const isWeights = (value: unknown): value is number[] => Array.isArray(value) && value.every(isAboveZero);
const isTextIdOrNull = (value: unknown): value is string | null => value === null || isText(value);
const isTimestampOrNull = (value: unknown): value is string | null => value === null || isTimestamp(value);
const isTimestampOrMissing = (value: unknown): value is string | undefined => value === undefined || isTimestamp(value);
const isGoal = (value: unknown): value is PlanAnswers["goal"] => typeof value === "string" && Object.hasOwn(GOAL_LABELS, value);
const isExperience = (value: unknown): value is PlanAnswers["experience"] =>
  value === "new" || value === "some" || value === "long";
const isRange = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && value.every(isWholeIn(1, 1000)) && Number(value[0]) <= Number(value[1]);
const isPairedOrMissing = (value: unknown): value is boolean | undefined => value === undefined || isBoolean(value);

/** For lists without a key of their own. */
const readItems = <T>(value: unknown, kind: string, read: (item: Record<string, unknown>, where: string) => T): T[] =>
  (check(value, Array.isArray, `${kind} list`) as unknown[]).map((item, index) => {
    const where = `${kind} ${index + 1}`;
    return read(check(item, isObject, where), where);
  });

function readPlace(item: Record<string, unknown>, where: string): Place {
  const bars = check(item.bars, isObject, `${where}, bars`);
  return {
    id: check(item.id, isText, `${where}, id`),
    name: check(item.name, isText, `${where}, name`),
    equipment: [...check(item.equipment, isTexts, `${where}, equipment`)],
    dumbbells: check(item.dumbbells, isWeights, `${where}, dumbbells`).toSorted((a, b) => a - b),
    dumbbellPairs: check(item.dumbbellPairs, isBoolean, `${where}, dumbbell pairs`),
    kettlebells: check(item.kettlebells, isWeights, `${where}, kettlebells`).toSorted((a, b) => a - b),
    kettlebellPairs: check(item.kettlebellPairs, isBoolean, `${where}, kettlebell pairs`),
    bars: Object.fromEntries(Object.entries(bars).map(([id, kg]) => [id, check(kg, isZeroOrMore, `${where}, bar`)])),
    plates: readItems(item.plates, `${where}, plate`, ({ kg, count }, plate) => ({
      kg: check(kg, isAboveZero, `${plate}, kg`),
      // The app tries all combinations, so the number has a limit.
      count: check(count, isWholeIn(1, 50), `${plate}, count`),
    })),
    createdAt: check(item.createdAt, isTimestamp, `${where}, time added`),
    updatedAt: check(item.updatedAt, isTimestamp, `${where}, time changed`),
  };
}

const readCardioKind = ({ activity, zone, minutes, intervals }: Record<string, unknown>, where: string) => {
  const parts = intervals === null ? null : check(intervals, isObject, `${where}, intervals`);
  return {
    activity: check(activity, isText, `${where}, activity`),
    zone: check(zone, isZone, `${where}, zone`),
    minutes: check(minutes, isAboveZero, `${where}, minutes`),
    intervals: parts && {
      count: check(parts.count, isWholeIn(1, 100), `${where}, intervals`),
      workMinutes: check(parts.workMinutes, isAboveZero, `${where}, intervals`),
      restMinutes: check(parts.restMinutes, isZeroOrMore, `${where}, intervals`),
    },
  };
};

const isWholeOrMissing =
  (min: number, max: number) =>
  (value: unknown): value is number | undefined =>
    value === undefined || isWholeIn(min, max)(value);

function readHeart({ age, maxHeartRate }: Record<string, unknown>): Pick<WorkoutPlan["answers"], "age" | "maxHeartRate"> {
  return {
    ...(check(age, isWholeOrMissing(...AGE), "workout plan, age") !== undefined && { age: age as number }),
    ...(check(maxHeartRate, isWholeOrMissing(...MAX_HEART_RATE), "workout plan, heart rate") !== undefined && {
      maxHeartRate: maxHeartRate as number,
    }),
  };
}

const readPlannedExercise = (item: Record<string, unknown>, where: string): PlannedExercise => ({
  ...readTarget(item, where),
  sets: check(item.sets, isWholeIn(1, 50), `${where}, sets`),
});

const readTarget = (item: Record<string, unknown>, where: string): Omit<PlannedExercise, "sets"> => ({
  exerciseId: check(item.exerciseId, isText, `${where}, exercise`),
  range: [...check(item.range, isRange, `${where}, repetitions`)],
  restSeconds: check(item.restSeconds, isZeroOrMore, `${where}, rest`),
  ...(check(item.paired, isPairedOrMissing, `${where}, pair`) && { paired: true }),
});

const readLoggedExercise = (item: Record<string, unknown>, where: string): LoggedExercise => ({
  ...readTarget(item, where),
  name: check(item.name, isText, `${where}, name`),
  sets: readItems(item.sets, `${where}, set`, ({ kg, count, done }, set) => ({
    kg: check(kg, isZeroOrMoreOrNull, `${set}, kg`),
    count: check(count, isZeroOrMoreOrNull, `${set}, count`),
    done: check(done, isBoolean, `${set}, done`),
  })),
});

const readPlannedWorkout = (item: Record<string, unknown>, where: string): PlannedWorkout => ({
  weekday: check(item.weekday, isWeekday, `${where}, day`),
  placeId: check(item.placeId, isText, `${where}, place`),
  name: check(item.name, isText, `${where}, name`),
  exercises: readItems(item.exercises, `${where}, exercise`, readPlannedExercise),
});

function readWorkoutPlan(value: unknown): WorkoutPlan {
  const plan = check(value, isObject, "workout plan");
  const answers = check(plan.answers, isObject, "workout plan, answers");
  return {
    answers: {
      goal: check(answers.goal, isGoal, "workout plan, goal"),
      experience: check(answers.experience, isExperience, "workout plan, experience"),
      days: readList(
        answers.days,
        "workout plan, day",
        ({ weekday, placeId }, where) => ({
          weekday: check(weekday, isWeekday, where),
          placeId: check(placeId, isText, `${where}, place`),
        }),
        ({ weekday }) => String(weekday),
      ).sort((a, b) => a.weekday - b.weekday),
      minutes: check(answers.minutes, isAboveZero, "workout plan, minutes"),
      focus: [...check(answers.focus, isTexts, "workout plan, focus")],
      easyOn: [...check(answers.easyOn, isTexts, "workout plan, joints")],
      pairs: check(answers.pairs, isBoolean, "workout plan, pairs"),
      cardio: readItems(answers.cardio, "workout plan, cardio", (item, where) => ({
        ...readCardioKind(item, where),
        weekdays: [...check(item.weekdays, isWeekdays, `${where}, days`)],
      })),
      ...readHeart(answers),
    },
    workouts: readItems(plan.workouts, "planned workout", readPlannedWorkout),
    hidden: [...check(plan.hidden, isTexts, "workout plan, hidden exercises")],
    startDay: check(plan.startDay, isDayText, "workout plan, start"),
    daysFrom: check(plan.daysFrom, isDayText, "workout plan, first day"),
    updatedAt: check(plan.updatedAt, isTimestamp, "workout plan, time changed"),
  };
}

function readWorkout(item: Record<string, unknown>, where: string): Workout {
  const restUntil = check(item.restUntil, isTimestampOrMissing, `${where}, rest`);
  return {
    id: check(item.id, isText, `${where}, id`),
    date: check(item.date, isDayText, `${where}, date`),
    name: check(item.name, isText, `${where}, name`),
    plannedFor: item.plannedFor === null ? null : check(item.plannedFor, isWeekday, `${where}, planned day`),
    placeId: check(item.placeId, isTextIdOrNull, `${where}, place`),
    startedAt: check(item.startedAt, isTimestamp, `${where}, start`),
    finishedAt: check(item.finishedAt, isTimestampOrNull, `${where}, end`),
    exercises: readItems(item.exercises, `${where}, exercise`, readLoggedExercise),
    cardio: item.cardio === null ? null : readCardioKind(check(item.cardio, isObject, `${where}, cardio`), `${where}, cardio`),
    ...(restUntil && { restUntil }),
    updatedAt: check(item.updatedAt, isTimestamp, `${where}, time changed`),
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
    places: mergeNewest(current.places, incoming.places, byId),
    workouts: mergeNewest(current.workouts, incoming.workouts, byId),
    workoutPlan: mergeNewest(toList(current.workoutPlan), toList(incoming.workoutPlan), () => "plan")[0] ?? null,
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

const toList = <T>(item: T | null): T[] => (item === null ? [] : [item]);

function mergeNewest<T extends { updatedAt: string }>(current: T[], incoming: T[], keyOf: (item: T) => string): T[] {
  const merged = new Map(current.map((item) => [keyOf(item), item]));
  for (const item of incoming) {
    const existing = merged.get(keyOf(item));
    if (!existing || Date.parse(item.updatedAt) > Date.parse(existing.updatedAt)) merged.set(keyOf(item), item);
  }
  return [...merged.values()];
}
