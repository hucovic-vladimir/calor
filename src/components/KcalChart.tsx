import { useState } from "react";
import { formatDay } from "../dates.ts";
import { axisTicks, type HistoryDay } from "../history.ts";
import { formatKcal } from "../numbers.ts";
import { BASELINE, CHART_HEIGHT, dayColumns, dayLabels, PLOT, useWidth } from "./chart.ts";

type Props = { days: HistoryDay[]; goal: number | null; onOpenDay: (day: string) => void };

/**
 * Daily kcal as bars, with the goal line. Tapping a column opens that day.
 * The list of days on the same screen gives the same values and actions to
 * screen readers and keyboards, so the chart itself is one image to them.
 */
export function KcalChart({ days, goal, onOpenDay }: Props) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState<number | null>(null);

  const values = days.map((item) => item.totals?.kcal.value ?? 0);
  const top = Math.max(...values, goal ?? 0, 1) * 1.05;
  const y = (value: number) => BASELINE - (value / top) * PLOT.height;
  const { slot, center, indexAt } = dayColumns(width, days.length);
  const barWidth = Math.min(24, slot - Math.min(2, slot * 0.3));
  const activeDay = active === null ? undefined : days[active];

  return (
    <figure className="chart">
      <figcaption>
        {activeDay ? (
          <span>
            <strong>{activeDay.totals ? `${formatKcal(activeDay.totals.kcal.value)} kcal` : "Nothing logged"}</strong>{" "}
            {formatDay(activeDay.day)}
          </span>
        ) : (
          <strong>kcal per day</strong>
        )}
        {/* Named here rather than on the line, where it would cover the bars. */}
        {goal !== null && (
          <span className="chart-key">
            <svg width="22" height="2" aria-hidden="true">
              <line className="goal" x2="22" y1="1" y2="1" />
            </svg>
            Goal {formatKcal(goal)}
          </span>
        )}
      </figcaption>
      <div ref={ref}>
        {width > 0 && (
          <svg
            width={width}
            height={CHART_HEIGHT}
            role="img"
            aria-label={`Bar chart of kcal per day${goal ? `, with the goal of ${formatKcal(goal)}` : ""}. The list below has the same values.`}
            onPointerMove={(event) => setActive(indexAt(event))}
            onPointerDown={(event) => setActive(indexAt(event))}
            onPointerLeave={() => setActive(null)}
            onPointerCancel={() => setActive(null)}
            onClick={(event) => onOpenDay(days[indexAt(event)]!.day)}
          >
            {/* Makes the empty parts of the chart respond too. */}
            <rect width={width} height={CHART_HEIGHT} fill="transparent" />
            {axisTicks(top).map((tick) => (
              <g key={tick}>
                <line className="grid" x1={PLOT.left} x2={width} y1={y(tick)} y2={y(tick)} />
                <text className="axis" x={PLOT.left - 6} y={y(tick)} dy="0.35em" textAnchor="end">
                  {formatKcal(tick)}
                </text>
              </g>
            ))}
            {values.map((value, index) =>
              value > 0 ? (
                <path
                  key={days[index]!.day}
                  className={active === null || active === index ? "bar" : "bar dimmed"}
                  d={barPath(center(index) - barWidth / 2, y(value), barWidth, BASELINE)}
                />
              ) : null,
            )}
            {dayLabels(days.map(({ day }) => day), width).map(({ day, x, label }) => (
              <text key={day} className="axis" x={x} y={BASELINE + 17} textAnchor="middle">
                {label}
              </text>
            ))}
            {goal !== null && <line className="goal" x1={PLOT.left} x2={width} y1={y(goal)} y2={y(goal)} />}
          </svg>
        )}
      </div>
    </figure>
  );
}

/** Rounded at the value, square at the baseline. */
function barPath(x: number, top: number, width: number, baseline: number): string {
  const r = Math.min(4, width / 2, baseline - top);
  return `M${x} ${baseline}V${top + r}q0 ${-r} ${r} ${-r}h${width - 2 * r}q${r} 0 ${r} ${r}V${baseline}z`;
}
