import Dexie, { type EntityTable } from "dexie";
import type { LogEntry, UserFood } from "../types.ts";

type Setting = { key: string; value: unknown };

/**
 * The user's own data. The food lists shipped with the app are read-only and
 * never stored here.
 *
 * To change the schema, add a `version(2)` with an upgrade function. Never
 * edit a version that has been released.
 */
class CalorDb extends Dexie {
  entries!: EntityTable<LogEntry, "id">;
  userFoods!: EntityTable<UserFood, "id">;
  settings!: EntityTable<Setting, "key">;

  constructor() {
    super("calor");
    this.version(1).stores({
      entries: "id, date",
      userFoods: "id, code",
      settings: "key",
    });
  }
}

export const db = new CalorDb();
