import { Icon } from "../components/Icon.tsx";
import { InstallNote } from "../components/InstallNote.tsx";
import { PlanEndedNote } from "../components/PlanEndedNote.tsx";
import { Photo } from "../components/Photo.tsx";
import { Meter } from "../components/Meter.tsx";
import { TabBar } from "../components/TabBar.tsx";
import { addDays, formatDay, relativeDay } from "../dates.ts";
import type { Catalog } from "../foods/catalog.ts";
import { formatGrams, formatKcal, formatTotalGrams } from "../numbers.ts";
import { MACRO_LABELS, MACROS, nutrientsFor, sumNutrients, type Totals } from "../nutrition.ts";
import { openScreen, path, replaceScreen } from "../router.ts";
import { useDayEntries } from "../storage/index.ts";
import type { Goals, LogEntry } from "../types.ts";

type Props = { day: string; today: string; goals: Goals | undefined; foods: Foods };
type Foods = Catalog["foods"];

export function Today({ day, today, goals, foods }: Props) {
  const showDay = (target: string) => replaceScreen(path("/", { day: target === today ? null : target }));
  const relative = relativeDay(day, today);

  return (
    <>
      <header className="day-header">
        <button type="button" className="icon-button" aria-label="Previous day" onClick={() => showDay(addDays(day, -1))}>
          <Icon name="back" />
        </button>
        <h1 aria-live="polite">
          {relative ?? formatDay(day)}
          {relative && <span className="detail">{formatDay(day)}</span>}
        </h1>
        <button type="button" className="icon-button" aria-label="Next day" onClick={() => showDay(addDays(day, 1))}>
          <Icon name="forward" />
        </button>
      </header>

      {/* Keyed by day, so one day's entries never show under another date. */}
      <main>
        <InstallNote />
        <PlanEndedNote today={today} />
        {goals && <DayLog key={day} {...{ day, goals, foods }} />}
      </main>

      <TabBar current={day === today ? "today" : null} day={day === today ? null : day} />
    </>
  );
}

function DayTotals({ totals, goals }: { totals: Totals; goals: Goals }) {
  const incomplete = MACROS.some((macro) => totals[macro].missing > 0);
  const kcal = Math.round(totals.kcal.value);
  return (
    <section className="totals" aria-label="Totals">
      <p className="kcal-total" data-testid="total-kcal">
        <strong>{formatKcal(kcal)}</strong> kcal
      </p>
      {goals.kcal !== null && (
        <>
          <Meter value={kcal} goal={goals.kcal} />
          <p data-testid="goal-kcal">
            {kcal <= goals.kcal
              ? `${formatKcal(goals.kcal - kcal)} left of ${formatKcal(goals.kcal)}`
              : `${formatKcal(kcal - goals.kcal)} over the goal of ${formatKcal(goals.kcal)}`}
          </p>
        </>
      )}
      <dl className="nutrients">
        {MACROS.map((macro) => {
          const goal = goals[macro];
          return (
            <div key={macro}>
              <dt>{MACRO_LABELS[macro]}</dt>
              <dd data-testid={`total-${macro}`}>
                {formatTotalGrams(totals[macro])}
                {goal !== null && (
                  <>
                    <Meter value={totals[macro].value} goal={goal} />{" "}
                    <span className="of-goal">of {formatGrams(goal)}</span>
                  </>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      {incomplete && <p className="muted note">≥ or “unknown” means some foods below have no value for that nutrient.</p>}
    </section>
  );
}

function DayLog({ day, goals, foods }: { day: string; goals: Goals; foods: Foods }) {
  const entries = useDayEntries(day);
  if (!entries) return null;

  return (
    <>
      <DayTotals totals={sumNutrients(entries)} goals={goals} />

      {entries.length === 0 ? (
        <p className="empty">Nothing logged for this day yet.</p>
      ) : (
        <ul className="food-list" aria-label="Entries">
          {entries.map((entry) => (
            <li key={entry.id}>
              <EntryRow entry={entry} photo={foods.get(entry.foodRef)?.photo} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function EntryRow({ entry, photo }: { entry: LogEntry; photo: string | undefined }) {
  const nutrients = nutrientsFor(entry.per100, entry.amount);
  const missing = MACROS.filter((macro) => nutrients[macro] === null).map((macro) => MACRO_LABELS[macro].toLowerCase());
  return (
    <button type="button" className="food-row" onClick={() => openScreen(path("/entry", { id: entry.id }))}>
      <Photo photo={photo} size="small" />
      <span className="food-text">
        <span className="food-name" lang="cs">
          {entry.name}
        </span>
        <span className="muted">
          {entry.amount.toLocaleString("en-GB")} {entry.unit ?? "g"}
          {entry.brand && <span lang="cs">, {entry.brand}</span>}
        </span>
        {missing.length > 0 && <span className="muted">No value for {missing.join(", ")}</span>}
      </span>
      <span className="food-kcal">
        <strong>{formatKcal(nutrients.kcal)}</strong> kcal
      </span>
    </button>
  );
}
