import { useState, type MouseEvent } from "react";
import { addDays, daysBetween, formatDay } from "../dates.ts";
import { rangeTicks } from "../history.ts";
import { BASELINE, CHART_HEIGHT, dayColumns, dayLabels, PLOT, useWidth } from "./chart.ts";

const MIN_DAYS = 28;
const MAX_DAYS = 182;

export type BestPoint = { day: string; value: number };

type Props = {
  /** Oldest first, and never empty. */
  points: BestPoint[];
  today: string;
  /** What the values are, for example "Most reps in a set". */
  title: string;
  format: (value: number) => string;
};

/** The best set of each time as a line. The list below the chart has the sets themselves. */
export function ExerciseChart({ points, today, title, format }: Props) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const dayCount = Math.min(MAX_DAYS, Math.max(MIN_DAYS, daysBetween(points[0]!.day, today) + 1));
  const first = addDays(today, 1 - dayCount);
  const shown = points.filter(({ day }) => day >= first && day <= today).map((point) => ({ ...point, index: daysBetween(first, point.day) }));
  if (shown.length === 0) return null;

  const values = shown.map(({ value }) => value);
  const { bottom, top, ticks } = rangeTicks(Math.min(...values), Math.max(...values));
  const y = (value: number) => BASELINE - ((value - bottom) / (top - bottom)) * PLOT.height;
  const { center, indexAt } = dayColumns(width, dayCount);
  const choose = (event: MouseEvent) => {
    const index = indexAt(event);
    setActive(shown.reduce((best, { index: other }, item) => (Math.abs(other - index) < Math.abs(shown[best]!.index - index) ? item : best), 0));
  };
  const point = shown[active ?? shown.length - 1] ?? shown.at(-1)!;

  return (
    <figure className="chart weight-chart">
      <figcaption>
        <span className="muted">{title}</span>
        <span>
          <strong>{format(point.value)}</strong> {formatDay(point.day)}
        </span>
      </figcaption>
      <div ref={ref}>
        {width > 0 && (
          <svg
            width={width}
            height={CHART_HEIGHT}
            role="img"
            aria-label={`Chart: ${title}. The list below has the sets.`}
            onPointerMove={choose}
            onPointerDown={choose}
            onPointerLeave={() => setActive(null)}
            onPointerCancel={() => setActive(null)}
          >
            <rect width={width} height={CHART_HEIGHT} fill="transparent" />
            {ticks.map((tick) => (
              <g key={tick}>
                <line className="grid" x1={PLOT.left} x2={width} y1={y(tick)} y2={y(tick)} />
                <text className="axis" x={PLOT.left - 6} y={y(tick)} dy="0.35em" textAnchor="end">
                  {tick.toLocaleString("en-GB")}
                </text>
              </g>
            ))}
            {shown.length > 1 && <polyline className="trend" points={shown.map(({ index, value }) => `${center(index)},${y(value)}`).join(" ")} />}
            {shown.map((item, index) => (
              <circle key={index} className={item === point && active !== null ? "best active" : "best"} cx={center(item.index)} cy={y(item.value)} r={4} />
            ))}
            {dayLabels(Array.from({ length: dayCount }, (_, index) => addDays(first, index)), width).map(({ day, x, label }) => (
              <text key={day} className="axis" x={x} y={BASELINE + 17} textAnchor="middle">
                {label}
              </text>
            ))}
          </svg>
        )}
      </div>
    </figure>
  );
}
