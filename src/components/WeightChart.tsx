import { useState, type MouseEvent } from "react";
import { formatDay } from "../dates.ts";
import { formatKg } from "../goals/plan.ts";
import { rangeTicks, type WeightDay } from "../history.ts";
import { BASELINE, CHART_HEIGHT, dayColumns, dayLabels, PLOT, useWidth } from "./chart.ts";

type Props = { days: WeightDay[]; onOpenDay: (day: string) => void };

/**
 * Weigh-ins as dots, with the trend as a line. Tapping opens the nearest one.
 * As with the kcal chart, the list of days gives the same values and actions.
 */
export function WeightChart({ days, onOpenDay }: Props) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState<number | null>(null);

  const dots = days.flatMap(({ weighedKg }, index) => (weighedKg === null ? [] : [{ index, kg: weighedKg }]));
  const line = days.flatMap(({ trendKg }, index) => (trendKg === null ? [] : [{ index, kg: trendKg }]));
  const all = [...dots, ...line].map(({ kg }) => kg);
  const { bottom, top, ticks } = rangeTicks(Math.min(...all), Math.max(...all));
  const y = (kg: number) => BASELINE - ((kg - bottom) / (top - bottom)) * PLOT.height;
  const { center, indexAt } = dayColumns(width, days.length);

  const nearest = (event: MouseEvent) => {
    const index = indexAt(event);
    return dots.reduce((best, dot) => (Math.abs(dot.index - index) < Math.abs(best.index - index) ? dot : best)).index;
  };
  const activeDay = active === null ? undefined : days[active];
  const [first, last] = [line[0], line.at(-1)];

  return (
    <figure className="chart weight-chart">
      <figcaption>
        {activeDay?.weighedKg ? (
          <span>
            <strong>{formatKg(activeDay.weighedKg)}</strong> {formatDay(activeDay.day)}
          </span>
        ) : first && last ? (
          <span data-testid="weight-trend">
            <strong>{formatKg(last.kg)}</strong> ({formatChange(last.kg - first.kg)})
          </span>
        ) : (
          <strong>{formatKg(dots.at(-1)!.kg)}</strong>
        )}
        {line.length > 0 && (
          <span className="chart-key">
            <svg width="8" height="8" aria-hidden="true">
              <circle className="dot" cx="4" cy="4" r="3" />
            </svg>
            Weigh-in
            <svg width="18" height="3" aria-hidden="true">
              <line className="trend" x2="18" y1="1.5" y2="1.5" />
            </svg>
            Trend
          </span>
        )}
      </figcaption>
      <div ref={ref}>
        {width > 0 && (
          <svg
            width={width}
            height={CHART_HEIGHT}
            role="img"
            aria-label="Chart of your weight. The list below has the same values."
            onPointerMove={(event) => setActive(nearest(event))}
            onPointerDown={(event) => setActive(nearest(event))}
            onPointerLeave={() => setActive(null)}
            onPointerCancel={() => setActive(null)}
            onClick={(event) => onOpenDay(days[nearest(event)]!.day)}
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
            {active !== null && <line className="grid" x1={center(active)} x2={center(active)} y1={PLOT.top} y2={BASELINE} />}
            {dots.map(({ index, kg }) => (
              <circle
                key={days[index]!.day}
                className={index === active ? "dot active" : "dot"}
                cx={center(index)}
                cy={y(kg)}
                r={days.length > 31 ? 2.5 : 3.5}
              />
            ))}
            {line.length > 1 && (
              <polyline className="trend" points={line.map(({ index, kg }) => `${center(index)},${y(kg)}`).join(" ")} />
            )}
            {dayLabels(days.map(({ day }) => day), width).map(({ day, x, label }) => (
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

function formatChange(kg: number): string {
  const rounded = Math.round(Math.abs(kg) * 10) / 10;
  return rounded === 0 ? "no change" : `${kg < 0 ? "−" : "+"}${formatKg(rounded)}`;
}
