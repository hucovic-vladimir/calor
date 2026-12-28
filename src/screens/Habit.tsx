import { HabitCounts } from "../components/HabitCounts.tsx";
import { gridDayCount, HabitGrid, HabitLegend } from "../components/HabitGrid.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { formatDay, useTime } from "../dates.ts";
import { currentSchedule, describeSchedule, describeState, habitDays, indexChecks, scheduleOn } from "../habits/habits.ts";
import { openScreen, openTab, path } from "../router.ts";
import type { HabitRecords } from "../storage/index.ts";

/** One habit's history. Its days open on the list, where they can be corrected. */
export function Habit({ id, today, records }: { id: string; today: string; records: HabitRecords }) {
  const now = useTime();
  const habit = records.habits.find((item) => item.id === id);
  if (!habit) {
    return (
      <>
        <ScreenHeader title="Habit" back="/habits" />
        <main>
          <p className="empty">This habit has been deleted.</p>
        </main>
      </>
    );
  }
  const days = habitDays(habit, indexChecks(records.checks), today, gridDayCount(today));
  const listed = days.filter(({ state }) => state !== "off").reverse();

  return (
    <>
      <ScreenHeader title={habit.name} detail={describeSchedule(currentSchedule(habit))} back="/habits" />
      <main className="habit">
        <div className="habit-card">
          <HabitCounts {...{ habit, days }} />
          <HabitGrid {...{ habit, days }} />
          <HabitLegend />
        </div>
        <button type="button" className="secondary" onClick={() => openScreen(path("/habit-form", { id }))}>
          Edit habit
        </button>
        {listed.length > 0 && (
          <section>
            <div className="list-heading">
              <h2>Days</h2>
            </div>
            <ul className="food-list" aria-label="Days">
              {listed.map((item) => (
                <li key={item.day}>
                  <button
                    type="button"
                    className="food-row"
                    onClick={() => openTab(path("/habits", { day: item.day === today ? null : item.day }))}
                  >
                    <span>{item.day === today ? "Today" : formatDay(item.day)}</span>
                    <span className="muted">{describeState(item, scheduleOn(habit, item.day)?.time ?? null, now)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
