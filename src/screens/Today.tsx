import { Icon } from "../components/Icon.tsx";
import { addDays, formatDay, relativeDay } from "../dates.ts";
import { formatKcal, formatTotalGrams } from "../numbers.ts";
import { MACRO_LABELS, MACROS, nutrientsFor, sumNutrients } from "../nutrition.ts";
import { openScreen, path, replaceScreen } from "../router.ts";
import { useDayEntries } from "../storage/index.ts";
import type { LogEntry } from "../types.ts";

type Props = { day: string; today: string; onAdd: () => void };

export function Today({ day, today, onAdd }: Props) {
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

      <main>
        {/* Keyed by day, so one day's entries never show under another date. */}
        <DayLog key={day} day={day} />
      </main>

      <div className="bottom-bar">
        {day !== today && (
          <button type="button" className="secondary" onClick={() => showDay(today)}>
            Go to today
          </button>
        )}
        <button type="button" className="primary" onClick={onAdd}>
          <Icon name="plus" />
          Add food
        </button>
      </div>
    </>
  );
}

function DayLog({ day }: { day: string }) {
  const entries = useDayEntries(day);
  if (!entries) return null;
  const totals = sumNutrients(entries);
  const incomplete = MACROS.some((macro) => totals[macro].missing > 0);

  return (
    <>
      <section className="totals" aria-label="Totals">
        <p className="kcal-total" data-testid="total-kcal">
          <strong>{formatKcal(totals.kcal.value)}</strong> kcal
        </p>
        <dl className="nutrients">
          {MACROS.map((macro) => (
            <div key={macro}>
              <dt>{MACRO_LABELS[macro]}</dt>
              <dd data-testid={`total-${macro}`}>{formatTotalGrams(totals[macro])}</dd>
            </div>
          ))}
        </dl>
        {incomplete && (
          <p className="muted note">≥ or “unknown” means some foods below have no value for that nutrient.</p>
        )}
      </section>

      {entries.length === 0 ? (
        <p className="empty">Nothing logged for this day yet.</p>
      ) : (
        <ul className="food-list" aria-label="Entries">
          {entries.map((entry) => (
            <li key={entry.id}>
              <EntryRow entry={entry} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function EntryRow({ entry }: { entry: LogEntry }) {
  const nutrients = nutrientsFor(entry.per100, entry.amount);
  const missing = MACROS.filter((macro) => nutrients[macro] === null).map((macro) => MACRO_LABELS[macro].toLowerCase());
  return (
    <button type="button" className="food-row" onClick={() => openScreen(path("/entry", { id: entry.id }))}>
      <span className="food-text">
        <span className="food-name" lang="cs">
          {entry.name}
        </span>
        <span className="muted">
          {entry.amount.toLocaleString("en-GB")} g{entry.brand && <span lang="cs">, {entry.brand}</span>}
        </span>
        {missing.length > 0 && <span className="muted">No value for {missing.join(", ")}</span>}
      </span>
      <span className="food-kcal">
        <strong>{formatKcal(nutrients.kcal)}</strong> kcal
      </span>
    </button>
  );
}
