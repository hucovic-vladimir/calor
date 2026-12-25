import { useMemo } from "react";
import { FoodList } from "../components/FoodList.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import type { Catalog } from "../foods/catalog.ts";
import { searchFoods } from "../foods/search.ts";
import { suggestFoods, type UsageMap } from "../foods/usage.ts";
import { openScreen, path } from "../router.ts";
import type { Food } from "../types.ts";

type Props = {
  /** null means today. */
  day: string | null;
  dayLabel: string | null;
  query: string;
  onQueryChange: (query: string) => void;
  catalog: Catalog;
  usage: UsageMap | undefined;
};

export function AddFood({ day, dayLabel, query, onQueryChange, catalog, usage }: Props) {
  const choose = (food: Food) => openScreen(path("/add", { day, food: food.ref }));
  const typed = query.trim();

  return (
    <>
      <ScreenHeader title="Add food" detail={dayLabel} back={path("/", { day })} />
      <main>
        <div className="search-box">
          <input
            type="search"
            aria-label="Search foods"
            placeholder="Search by name or brand"
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="search"
            value={query}
            onChange={(event) => onQueryChange(event.currentTarget.value)}
          />
        </div>
        <div className="add-actions">
          <button type="button" className="secondary" onClick={() => openScreen(path("/scan", { day }))}>
            Scan barcode
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => openScreen(path("/food", { day, name: typed || null }))}
          >
            Add manually
          </button>
        </div>

        {catalog.status === "failed" && (
          <div className="empty" role="alert">
            <p>The food list didn't load. Check your connection, then try again.</p>
            <button type="button" className="secondary" onClick={catalog.retry}>
              Try again
            </button>
          </div>
        )}
        {usage && typed === "" && <Suggestions usage={usage} catalog={catalog} onChoose={choose} />}
        {usage && typed !== "" && <Results query={typed} catalog={catalog} usage={usage} onChoose={choose} />}
      </main>
    </>
  );
}

type ResultsProps = { query: string; catalog: Catalog; usage: UsageMap; onChoose: (food: Food) => void };

function Results({ query, catalog, usage, onChoose }: ResultsProps) {
  const results = useMemo(() => searchFoods(catalog.index, query, usage), [catalog, query, usage]);
  if (catalog.status === "loading") return <p className="empty">Loading the food list…</p>;
  if (results.length > 0) return <FoodList title="Results" foods={results} onChoose={onChoose} />;
  if (catalog.status === "failed") return null;
  return <p className="empty">No food matches “{query}”. You can add it manually.</p>;
}

type SuggestionsProps = { usage: UsageMap; catalog: Catalog; onChoose: (food: Food) => void };

function Suggestions({ usage, catalog, onChoose }: SuggestionsProps) {
  const { recent, frequent } = suggestFoods(usage);
  if (recent.length === 0) return <p className="empty">Foods you log will appear here, so you can add them again quickly.</p>;
  const current = (food: Food) => catalog.foods.get(food.ref) ?? food;
  return (
    <>
      <FoodList title="Recent" foods={recent.map(current)} onChoose={onChoose} />
      {frequent.length > 0 && <FoodList title="Logged often" foods={frequent.map(current)} onChoose={onChoose} />}
    </>
  );
}
