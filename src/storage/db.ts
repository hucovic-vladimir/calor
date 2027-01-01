import Dexie, { type EntityTable, type Table } from "dexie";
import type { GoalPlan, Habit, HabitCheck, LogEntry, Place, UserFood, WeighIn, Workout } from "../types.ts";

type Setting = { key: string; value: unknown };

/**
 * The user's own data. The food lists shipped with the app are read-only and
 * never stored here.
 *
 * To change the schema, add another version, with an upgrade function if data
 * has to move. Never edit a version that has been released.
 */
class CalorDb extends Dexie {
  entries!: EntityTable<LogEntry, "id">;
  userFoods!: EntityTable<UserFood, "id">;
  settings!: EntityTable<Setting, "key">;
  weights!: EntityTable<WeighIn, "date">;
  habits!: EntityTable<Habit, "id">;
  habitChecks!: Table<HabitCheck, [habitId: string, date: string]>;
  places!: EntityTable<Place, "id">;
  workouts!: EntityTable<Workout, "id">;

  constructor() {
    super("calor");
    this.version(1).stores({
      entries: "id, date",
      userFoods: "id, code",
      settings: "key",
    });
    this.version(2)
      .stores({ weights: "date" })
      .upgrade(async (transaction) => {
        // The weight the goals were calculated from is the first weigh-in.
        const saved = await transaction.table<Setting>("settings").get("goalPlan");
        const plan = saved?.value as GoalPlan | null | undefined;
        if (!plan) return;
        const weighIn: WeighIn = { date: plan.startDay, weightKg: plan.weightKg, updatedAt: new Date().toISOString() };
        await transaction.table<WeighIn>("weights").put(weighIn);
      });
    this.version(3).stores({ habits: "id", habitChecks: "[habitId+date]" });
    this.version(4).stores({ places: "id", workouts: "id, date" });
  }
}

export const db = new CalorDb();
