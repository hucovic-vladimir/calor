import { addDays, formatDay, relativeDay } from "../dates.ts";
import { Icon } from "./Icon.tsx";

type Props = {
  day: string;
  today: string;
  /** The last day that can be opened, if there is one. */
  lastDay?: string;
  onChange: (day: string) => void;
};

/** The day being shown, with arrows to the days around it. */
export function DayHeader({ day, today, lastDay, onChange }: Props) {
  const relative = relativeDay(day, today);
  return (
    <header className="day-header">
      <button type="button" className="icon-button" aria-label="Previous day" onClick={() => onChange(addDays(day, -1))}>
        <Icon name="back" />
      </button>
      <h1 aria-live="polite">
        {relative ?? formatDay(day)}
        {relative && <span className="detail">{formatDay(day)}</span>}
      </h1>
      <button
        type="button"
        className="icon-button"
        aria-label="Next day"
        disabled={day === lastDay}
        onClick={() => onChange(addDays(day, 1))}
      >
        <Icon name="forward" />
      </button>
    </header>
  );
}
