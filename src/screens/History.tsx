import { useMemo } from "react";
import { KcalChart } from "../components/KcalChart.tsx";
import { TabBar } from "../components/TabBar.tsx";
import { WeightChart } from "../components/WeightChart.tsx";
import { addDays, formatDay } from "../dates.ts";
import { formatKg } from "../goals/plan.ts";
import { averageDay, summarizeDays, summarizeWeights } from "../history.ts";
import { formatKcal, formatTotalGrams } from "../numbers.ts";
import { MACRO_LABELS, MACROS } from "../nutrition.ts";
import { openTab, path, replaceScreen } from "../router.ts";
import { useEntriesBetween } from "../storage/index.ts";
import type { Goals, WeighIn } from "../types.ts";

const RANGES = [7, 30, 90];
const LONGEST = 90;

type Props = { today: string; range: string | null; goals: Goals | undefined; weighIns: WeighIn[] | undefined };

export function History({ today, range, goals, weighIns }: Props) {
  const dayCount = RANGES.find((item) => String(item) === range) ?? 7;
  // Always loads the longest range, so switching between them is instant.
  const entries = useEntriesBetween(addDays(today, 1 - LONGEST), today);
  const all = useMemo(() => entries && summarizeDays(entries, today, LONGEST), [entries, today]);
  const openDay = (day: string) => openTab(path("/", { day: day === today ? null : day }));

  const allWeights = useMemo(() => all && weighIns && summarizeWeights(weighIns, all.map(({ day }) => day)), [all, weighIns]);

  const days = all?.slice(-dayCount);
  const weights = allWeights?.slice(-dayCount);
  const average = days && averageDay(days);
  const hasWeights = weights?.some(({ weighedKg }) => weighedKg !== null) ?? false;
  const rows = days?.map((item, index) => ({ ...item, weighedKg: weights?.[index]?.weighedKg ?? null })).reverse() ?? [];

  return (
    <>
      <header className="screen-header">
        <h1>History</h1>
      </header>
      <main>
        <div className="segments" role="group" aria-label="Period">
          {RANGES.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={item === dayCount}
              onClick={() => replaceScreen(path("/history", { days: String(item) }))}
            >
              {item} days
            </button>
          ))}
        </div>

        {days && weights && !average && !hasWeights && <p className="empty">Nothing logged in the last {dayCount} days.</p>}
        {days && weights && average && goals && (
          <>
            <KcalChart days={days} goal={goals.kcal} onOpenDay={openDay} />

            <section className="averages" aria-labelledby="averages-heading">
              <h2 id="averages-heading">Daily average</h2>
              <dl className="nutrients preview">
                <div>
                  <dt>Energy</dt>
                  <dd data-testid="average-kcal">{formatKcal(average.totals.kcal.value)} kcal</dd>
                </div>
                {MACROS.map((macro) => (
                  <div key={macro}>
                    <dt>{MACRO_LABELS[macro]}</dt>
                    <dd data-testid={`average-${macro}`}>{formatTotalGrams(average.totals[macro])}</dd>
                  </div>
                ))}
              </dl>
              <p className="muted note">
                Counts only the {average.dayCount === 1 ? "1 day" : `${average.dayCount} days`} with entries
                {days.at(-1)?.totals ? ", including today so far" : ""}.
                {MACROS.some((macro) => average.totals[macro].missing > 0) &&
                  " ≥ or “unknown” means some foods have no value for that nutrient."}
              </p>
            </section>
          </>
        )}

        {weights && hasWeights && (
          <section aria-labelledby="weight-heading">
            <div className="list-heading">
              <h2 id="weight-heading">Weight</h2>
            </div>
            <WeightChart days={weights} onOpenDay={openDay} />
          </section>
        )}

        {goals && weights && (average || hasWeights) && (
          <section>
            <div className="list-heading">
              <h2>Days</h2>
            </div>
            <ul className="food-list" aria-label="Days">
              {rows.map(({ day, totals, weighedKg }) =>
                totals || weighedKg !== null ? (
                  <li key={day}>
                    <button type="button" className="food-row" onClick={() => openDay(day)}>
                      <span className="food-text">
                        <span>{day === today ? "Today" : formatDay(day)}</span>
                        <span className="muted">
                          {totals
                            ? MACROS.map((macro) => `${MACRO_LABELS[macro]} ${formatTotalGrams(totals[macro])}`).join(", ")
                            : "No food logged"}
                        </span>
                        {weighedKg !== null && <span className="muted">Weight {formatKg(weighedKg)}</span>}
                      </span>
                      {totals && (
                        <span className="food-kcal">
                          <strong>{formatKcal(totals.kcal.value)}</strong> kcal
                        </span>
                      )}
                    </button>
                  </li>
                ) : null,
              )}
            </ul>
          </section>
        )}
      </main>
      <TabBar current="history" />
    </>
  );
}
