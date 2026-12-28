import { countDays, type HabitDay } from "../habits/habits.ts";
import type { Habit } from "../types.ts";

const COUNTED_DAYS = 30;

/** How often the habit was done lately. `days` end with today. */
export function HabitCounts({ habit, days }: { habit: Habit; days: HabitDay[] }) {
  const { done, of, onTime } = countDays(habit, days.slice(-COUNTED_DAYS));
  return (
    <span className="habit-counts">
      Last {COUNTED_DAYS} days:{" "}
      {of === 0 ? (
        "none over yet"
      ) : (
        <strong>
          {done} of {of} done
        </strong>
      )}
      {onTime !== null && `, ${onTime} on time`}
    </span>
  );
}
