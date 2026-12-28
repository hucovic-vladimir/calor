import { useMemo } from "react";
import { DayHeader } from "../components/DayHeader.tsx";
import { HabitCounts } from "../components/HabitCounts.tsx";
import { gridDayCount, HabitGrid, HabitLegend } from "../components/HabitGrid.tsx";
import { Icon } from "../components/Icon.tsx";
import { Meter } from "../components/Meter.tsx";
import { ReminderCard } from "../components/ReminderCard.tsx";
import { TabBar } from "../components/TabBar.tsx";
import { useTime } from "../dates.ts";
import { describeState, habitDay, habitDays, habitsOn, indexChecks, scheduleOn, sortHabits, type Checks } from "../habits/habits.ts";
import { openScreen, path, replaceScreen } from "../router.ts";
import { checkHabit, uncheckHabit, type HabitRecords } from "../storage/index.ts";
import type { Habit, HabitCheck } from "../types.ts";

type Props = {
  day: string;
  today: string;
  /** `undefined` while loading. */
  records: HabitRecords | undefined;
  onUnchecked: (habit: Habit, check: HabitCheck) => void;
};

export function Habits({ day, today, records, onUnchecked }: Props) {
  const checks = useMemo(() => records && indexChecks(records.checks), [records]);
  return (
    <>
      <DayHeader
        {...{ day, today }}
        lastDay={today}
        onChange={(target) => replaceScreen(path("/habits", { day: target === today ? null : target }))}
      />
      <main>
        {records && checks && (
          <>
            <ReminderCard habits={records.habits} />
            <DayList habits={records.habits} {...{ checks, day, today, onUnchecked }} />
            {records.habits.length > 0 && <HabitHistory habits={records.habits} {...{ checks, today }} />}
          </>
        )}
      </main>
      <TabBar current={day === today ? "habits" : null} adds="habit" />
    </>
  );
}

type ListProps = Pick<Props, "day" | "today" | "onUnchecked"> & { habits: Habit[]; checks: Checks };

function DayList({ habits, checks, day, today, onUnchecked }: ListProps) {
  const now = useTime();
  const listed = habitsOn(habits, checks, day, today);
  if (habits.length === 0) return <p className="empty">No habits yet. Tap Add to create your first one.</p>;
  if (listed.length === 0) return <p className="empty">No habits on this day.</p>;
  const items = listed.map((habit) => ({ habit, item: habitDay(habit, checks, day, today) }));
  const done = items.filter(({ item }) => item.check).length;

  return (
    <>
      <section className="totals" aria-label="Progress">
        <p className="kcal-total" data-testid="habits-done">
          <strong>{done}</strong> of {items.length} done
        </p>
        <Meter value={done} goal={items.length} />
      </section>
      <ul className="food-list" aria-label="Habits">
        {items.map(({ habit, item }) => (
          <li key={habit.id} className="habit-row">
            <button
              type="button"
              className="food-row"
              role="checkbox"
              aria-checked={item.check !== undefined}
              onClick={async () => {
                if (!item.check) return checkHabit(habit.id, day);
                await uncheckHabit(item.check);
                onUnchecked(habit, item.check);
              }}
            >
              <span className="check-mark">{item.check && <Icon name="check" />}</span>
              <span className="food-text">
                <span className="food-name">{habit.name}</span>
                <span className="muted">{describeState(item, scheduleOn(habit, day)?.time ?? null, now)}</span>
              </span>
            </button>
            <button
              type="button"
              className="habit-open"
              aria-label={`Open ${habit.name}`}
              onClick={() => openScreen(path("/habit", { id: habit.id }))}
            >
              <Icon name="forward" />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function HabitHistory({ habits, checks, today }: { habits: Habit[]; checks: Checks; today: string }) {
  return (
    <section aria-labelledby="habit-history-heading">
      <div className="habit-heading">
        <h2 id="habit-history-heading">History</h2>
        <HabitLegend />
      </div>
      <ul className="habit-cards" aria-label="History">
        {sortHabits(habits, today).map((habit) => {
          const days = habitDays(habit, checks, today, gridDayCount(today));
          return (
            <li key={habit.id}>
              <button type="button" className="habit-card" onClick={() => openScreen(path("/habit", { id: habit.id }))}>
                <span className="food-name">{habit.name}</span>
                <HabitCounts {...{ habit, days }} />
                <HabitGrid {...{ habit, days }} />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
