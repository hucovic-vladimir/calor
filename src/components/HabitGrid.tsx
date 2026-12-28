import { formatMonth, weekdayOf } from "../dates.ts";
import { dayName, firstDay, type HabitDay, type HabitState } from "../habits/habits.ts";
import type { Habit } from "../types.ts";

export const GRID_WEEKS = 13;

/** How many days the grid shows: full weeks, and the current one up to today. */
export const gridDayCount = (today: string): number => (GRID_WEEKS - 1) * 7 + weekdayOf(today);

const CELL = 14;
const STEP = 17;
const LEFT = 34;
const TOP = 18;
const WIDTH = LEFT + GRID_WEEKS * STEP - (STEP - CELL);
const HEIGHT = TOP + 7 * STEP - (STEP - CELL);
const LABELLED_WEEKDAYS = [1, 3, 5, 7];
/** Room for a month's name before the next one. */
const MIN_LABEL_WEEKS = 3;

/**
 * One square per day, with the weeks side by side. `days` start on a Monday.
 * Only an image: the numbers beside it and the habit's list of days say the same.
 */
export function HabitGrid({ habit, days }: { habit: Habit; days: HabitDay[] }) {
  const isBefore = ({ day, state }: HabitDay) => state === "off" && day < firstDay(habit);
  return (
    <svg className="habit-grid" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      {monthLabels(days).map(({ week, label }) => (
        <text key={week} x={LEFT + week * STEP} y={11}>
          {label}
        </text>
      ))}
      {LABELLED_WEEKDAYS.map((weekday) => (
        <text key={weekday} x={0} y={TOP + (weekday - 1) * STEP + CELL / 2} dy="0.35em">
          {dayName(weekday)}
        </text>
      ))}
      {days.map((item, index) =>
        isBefore(item) ? null : (
          <g key={item.day} transform={`translate(${LEFT + Math.floor(index / 7) * STEP} ${TOP + (index % 7) * STEP})`}>
            <Mark state={item.state} />
          </g>
        ),
      )}
    </svg>
  );
}

/** At the first week that starts in a month, unless the next label would touch it. */
function monthLabels(days: HabitDay[]): { week: number; label: string }[] {
  const mondays = days.filter((_, index) => index % 7 === 0).map(({ day }) => day);
  const starts = mondays.flatMap((day, week) =>
    week === 0 || day.slice(0, 7) !== mondays[week - 1]!.slice(0, 7) ? [{ week, label: formatMonth(day) }] : [],
  );
  return starts.filter(({ week }, index) => (starts[index + 1]?.week ?? GRID_WEEKS) - week >= (index === 0 ? MIN_LABEL_WEEKS : 1));
}

/** Each state has its own shape, so it doesn't depend on colour. */
function Mark({ state }: { state: HabitState }) {
  const edge = CELL - 1.5;
  switch (state) {
    case "done":
      return <rect className="mark-done" width={CELL} height={CELL} rx="3" />;
    case "late":
      return (
        <>
          <rect className="mark-late" x="0.75" y="0.75" width={edge} height={edge} rx="2.5" />
          <rect className="mark-done" x="4" y="4" width={CELL - 8} height={CELL - 8} rx="1" />
        </>
      );
    case "missed":
      return <rect className="mark-missed" x="0.75" y="0.75" width={edge} height={edge} rx="2.5" />;
    case "open":
      return <rect className="mark-open" x="0.75" y="0.75" width={edge} height={edge} rx="2.5" />;
    case "off":
      return <circle className="mark-off" cx={CELL / 2} cy={CELL / 2} r="1.5" />;
  }
}

const LEGEND: [HabitState, string][] = [
  ["done", "Done"],
  ["late", "Late"],
  ["missed", "Missed"],
  ["off", "Day off"],
];

export function HabitLegend() {
  return (
    <ul className="habit-legend" aria-hidden="true">
      {LEGEND.map(([state, label]) => (
        <li key={state}>
          <svg width={CELL} height={CELL}>
            <Mark state={state} />
          </svg>
          {label}
        </li>
      ))}
    </ul>
  );
}
