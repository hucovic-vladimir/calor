import { describe, expect, it } from "vitest";
import { BackupError, mergeBackup, parseBackup, serializeBackup, type BackupData } from "./backup.ts";
import { DEFAULT_REMINDERS } from "./habits/habits.ts";
import type { GoalPlan, Habit, HabitCheck, LogEntry, Place, UserFood, WeighIn, Workout, WorkoutPlan } from "./types.ts";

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
  habits: [],
  habitChecks: [],
  places: [],
  workoutPlan: null,
  workouts: [],
};
const place: Place = {
  id: "p1",
  name: "Doma",
  equipment: ["dumbbells", "barbell", "plates"],
  dumbbells: [2, 4.5],
  dumbbellPairs: true,
  kettlebells: [],
  kettlebellPairs: false,
  bars: { barbell: 20 },
  plates: [{ kg: 1.25, count: 4 }],
  createdAt: "2026-12-24T10:00:00Z",
  updatedAt: "2026-12-24T10:00:00Z",
};
const workoutPlan: WorkoutPlan = {
  answers: {
    goal: "gain",
    experience: "some",
    days: [{ weekday: 1, placeId: "p1" }],
    minutes: 45,
    focus: ["arms"],
    easyOn: ["knees"],
    pairs: true,
    cardio: [
      { activity: "running", zone: 2, minutes: 30, intervals: null, weekdays: [2, 6] },
      { activity: "running", zone: 4, minutes: 38, intervals: { count: 4, workMinutes: 4, restMinutes: 3 }, weekdays: [4] },
    ],
    age: 34,
    maxHeartRate: 188,
  },
  workouts: [
    {
      weekday: 1,
      placeId: "p1",
      name: "Full body",
      exercises: [
        { exerciseId: "bench-press", sets: 3, range: [6, 12], restSeconds: 60, paired: true },
        { exerciseId: "barbell-row", sets: 2, range: [6, 12], restSeconds: 60 },
      ],
    },
  ],
  hidden: ["deadlift"],
  startDay: "2026-12-28",
  daysFrom: "2026-12-29",
  updatedAt: "2026-12-28T10:00:00Z",
};
const workout: Workout = {
  id: "w1",
  date: "2026-12-28",
  name: "Full body",
  plannedFor: 1,
  placeId: "p1",
  startedAt: "2026-12-28T10:00:00Z",
  finishedAt: null,
  exercises: [
    {
      exerciseId: "bench-press",
      name: "Barbell bench press",
      range: [6, 12],
      restSeconds: 120,
      sets: [
        { kg: 62.5, count: 8, done: true },
        { kg: null, count: null, done: false },
      ],
    },
  ],
  cardio: null,
  restUntil: "2026-12-28T10:07:00Z",
  updatedAt: "2026-12-28T10:05:00Z",
};
const habit = (id: string, name: string, updatedAt = "2026-12-24T10:00:00Z"): Habit => ({
  id,
  name,
  schedule: [
    { from: "2026-12-01", time: "08:00", weekdays: [1, 2, 3, 4, 5, 6, 7] },
    { from: "2026-12-20", time: null, weekdays: [1, 5] },
  ],
  reminders: DEFAULT_REMINDERS,
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt,
});
const habitCheck = (habitId: string, date: string, time: string | null, updatedAt = "2026-12-24T10:00:00Z"): HabitCheck => ({
  habitId,
  date,
  time,
  updatedAt,
});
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

  it("keeps habits, and reads files from before they existed", () => {
    const habits = [habit("h1", "Číst")];
    const habitChecks = [habitCheck("h1", "2026-12-19", "07:42"), habitCheck("h1", "2026-12-21", null)];
    const text = serializeBackup({ ...data, habits, habitChecks }, new Date());
    expect(parseBackup(text)).toMatchObject({ habits, habitChecks });
    const { habits: _, habitChecks: __, ...old } = exported();
    expect(parseBackup(JSON.stringify(old))).toMatchObject({ habits: [], habitChecks: [] });

    const damaged = (change: object) => JSON.stringify({ ...JSON.parse(text), ...change });
    const withHabit = (change: object) => damaged({ habits: [{ ...habits[0], ...change }] });
    const withRules = (change: object) => withHabit({ schedule: [{ ...habits[0]!.schedule[0], ...change }] });
    const withReminders = (change: object) => withHabit({ reminders: { ...DEFAULT_REMINDERS, ...change } });
    const cases: [string, string][] = [
      [withHabit({ name: " " }), "habit 1, name"],
      [withHabit({ schedule: [] }), "habit 1, schedule"],
      [withHabit({ schedule: [habits[0]!.schedule[0], habits[0]!.schedule[0]] }), "habit 1, schedule 2 is repeated"],
      [withRules({ time: "24:00" }), "habit 1, schedule 1, time"],
      [withRules({ time: "8:00" }), "habit 1, schedule 1, time"],
      [withRules({ weekdays: [] }), "habit 1, schedule 1, days"],
      [withRules({ weekdays: [1, 1] }), "habit 1, schedule 1, days"],
      [withRules({ weekdays: [0, 8] }), "habit 1, schedule 1, days"],
      [withReminders({ repeatMinutes: 0 }), "habit 1, repeated reminder"],
      [withReminders({ beforeMinutes: "60" }), "habit 1, reminder before"],
      [withReminders({ maxRepeats: 0 }), "habit 1, number of reminders"],
      [withHabit({ reminders: undefined }), "habit 1, reminders"],
      [damaged({ habits: [habits[0], habits[0]] }), "habit 2 is repeated"],
      [damaged({ habits: null }), "habit list"],
      [damaged({ habitChecks: [{ ...habitChecks[0], time: "now" }] }), "habit check 1, time"],
      [damaged({ habitChecks: [habitChecks[0], habitChecks[0]] }), "habit check 2 is repeated"],
    ];
    for (const [file, where] of cases) expect(() => parseBackup(file), where).toThrow(`(${where})`);
  });

  it("keeps workouts, and reads files from before they existed", () => {
    const run: Workout = {
      ...workout,
      id: "w2",
      plannedFor: null,
      placeId: null,
      finishedAt: "2026-12-28T11:00:00Z",
      exercises: [],
      cardio: { activity: "running", zone: 2, minutes: 30, intervals: null },
    };
    const habits: Habit[] = [{ ...habit("h1", "Workout"), follows: "workouts" }];
    const content = { ...data, habits, places: [place], workoutPlan, workouts: [workout, run] };
    const text = serializeBackup(content, new Date("2026-12-28T12:00:00Z"));
    expect(parseBackup(text)).toEqual({ ...content, exportedAt: "2026-12-28T12:00:00.000Z" });
    const { places: _, workoutPlan: __, workouts: ___, ...old } = exported();
    expect(parseBackup(JSON.stringify(old))).toMatchObject({ places: [], workoutPlan: null, workouts: [] });

    const damage: [string, (file: any) => void][] = [
      ["place 1, dumbbells", (file) => (file.places[0].dumbbells = [2, -1])],
      ["place 1, bar", (file) => (file.places[0].bars.barbell = "20")],
      ["place 1, plate 1, count", (file) => (file.places[0].plates[0].count = 1000)],
      ["place 2 is repeated", (file) => file.places.push(file.places[0])],
      ["workout plan, goal", (file) => (file.workoutPlan.answers.goal = "bulk")],
      ["workout plan, day 2 is repeated", (file) => file.workoutPlan.answers.days.push(file.workoutPlan.answers.days[0])],
      ["workout plan, cardio 1, zone", (file) => (file.workoutPlan.answers.cardio[0].zone = 6)],
      ["workout plan, age", (file) => (file.workoutPlan.answers.age = 3)],
      ["workout plan, cardio 2, intervals", (file) => (file.workoutPlan.answers.cardio[1].intervals.count = 0)],
      ["planned workout 1, exercise 2, repetitions", (file) => (file.workoutPlan.workouts[0].exercises[1].range = [12, 6])],
      ["workout 1, exercise 1, set 2, done", (file) => delete file.workouts[0].exercises[0].sets[1].done],
      ["workout 1, planned day", (file) => (file.workouts[0].plannedFor = 0)],
      ["workout 1, end", (file) => delete file.workouts[0].finishedAt],
      ["habit 1, plan", (file) => (file.habits[0].follows = "food")],
    ];
    for (const [where, change] of damage) {
      const file = JSON.parse(text);
      change(file);
      expect(() => parseBackup(JSON.stringify(file)), where).toThrow(`(${where})`);
    }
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

  it("keeps the newer copy of each habit and of each day it was done", () => {
    const current = {
      ...data,
      habits: [habit("a", "Read", "2026-12-25T10:00:00Z"), habit("b", "Run")],
      habitChecks: [habitCheck("a", "2026-12-24", "07:00"), habitCheck("a", "2026-12-25", "07:00")],
    };
    const incoming = {
      ...data,
      habits: [habit("a", "Old name"), habit("b", "Walk", "2026-12-26T10:00:00Z"), habit("c", "Stretch")],
      habitChecks: [habitCheck("a", "2026-12-24", "09:00", "2026-12-26T10:00:00Z"), habitCheck("b", "2026-12-24", null)],
    };
    const merged = mergeBackup(current, incoming);
    expect(merged.habits.map(({ name }) => name)).toEqual(["Read", "Walk", "Stretch"]);
    expect(merged.habitChecks.map(({ habitId, date, time }) => [habitId, date, time])).toEqual([
      ["a", "2026-12-24", "09:00"],
      ["a", "2026-12-25", "07:00"],
      ["b", "2026-12-24", null],
    ]);
  });

  it("keeps the newer workout plan, and the newer copy of each place and workout", () => {
    const newer = { ...workoutPlan, startDay: "2027-01-04", updatedAt: "2027-01-04T10:00:00Z" };
    expect(mergeBackup(data, { ...data, workoutPlan }).workoutPlan).toEqual(workoutPlan);
    expect(mergeBackup({ ...data, workoutPlan }, data).workoutPlan).toEqual(workoutPlan);
    expect(mergeBackup({ ...data, workoutPlan }, { ...data, workoutPlan: newer }).workoutPlan).toEqual(newer);
    expect(mergeBackup({ ...data, workoutPlan: newer }, { ...data, workoutPlan }).workoutPlan).toEqual(newer);
    const merged = mergeBackup(
      { ...data, places: [place], workouts: [workout] },
      { ...data, places: [{ ...place, name: "Garáž", updatedAt: "2026-12-29T10:00:00Z" }], workouts: [{ ...workout, name: "Old", updatedAt: "2026-12-28T10:01:00Z" }, { ...workout, id: "w2" }] },
    );
    expect(merged.places.map(({ name }) => name)).toEqual(["Garáž"]);
    expect(merged.workouts.map(({ name }) => name)).toEqual(["Full body", "Full body"]);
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
