import { useId } from "react";
import { dayName, EVERY_DAY } from "../habits/habits.ts";

type Props = {
  label: string;
  /** Sorted. */
  weekdays: number[];
  onChange: (weekdays: number[]) => void;
  error?: string | null;
  /** More than this can't be chosen. */
  max?: number;
};

export function WeekdayPicker({ label, weekdays, onChange, error, max = 7 }: Props) {
  const errorId = useId();
  const toggle = (weekday: number) =>
    onChange(weekdays.includes(weekday) ? weekdays.filter((item) => item !== weekday) : [...weekdays, weekday].sort((a, b) => a - b));
  return (
    <fieldset aria-describedby={error ? errorId : undefined}>
      <legend>{label}</legend>
      <div className="weekdays">
        {EVERY_DAY.map((weekday) => {
          const pressed = weekdays.includes(weekday);
          return (
            <button
              key={weekday}
              type="button"
              aria-pressed={pressed}
              disabled={!pressed && weekdays.length >= max}
              onClick={() => toggle(weekday)}
            >
              {dayName(weekday)}
            </button>
          );
        })}
      </div>
      {error && (
        <p id={errorId} className="error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
