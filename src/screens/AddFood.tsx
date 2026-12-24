import { useMemo } from "react";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import type { Catalog } from "../foods/catalog.ts";
import { searchFoods } from "../foods/search.ts";
import { suggestFoods, type UsageMap } from "../foods/usage.ts";
import { formatKcal } from "../numbers.ts";
import { openScreen, path } from "../router.ts";
import type { Food } from "../types.ts";

type Props = {
  /** null means today. */
  day: string | null;
  dayLabel: string | null;
  query: string;
  onQueryChange: (query: string) => void;
  catalog: Catalog | "loading" | "failed";
  onRetry: () => void;
  usage: UsageMap | undefined;
};

export function AddFood({ day, dayLabel, query, onQueryChange, catalog, onRetry, usage }: Props) {
  const choose = (food: Food) => openScreen(path("/add", { day, food: food.ref }));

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

        {catalog === "failed" && (
          <div className="empty" role="alert">
            <p>The food list didn't load. Check your connection, then try again.</p>
            <button type="button" className="secondary" onClick={onRetry}>
              Try again
            </button>
          </div>
        )}
        {query.trim() === "" ? (
          usage && <Suggestions usage={usage} catalog={catalog} onChoose={choose} />
        ) : catalog === "loading" || !usage ? (
          <p className="empty">Loading the food list…</p>
        ) : (
          catalog !== "failed" && <Results query={query} catalog={catalog} usage={usage} onChoose={choose} />
        )}
      </main>
    </>
  );
}

type ResultsProps = { query: string; catalog: Catalog; usage: UsageMap; onChoose: (food: Food) => void };

function Results({ query, catalog, usage, onChoose }: ResultsProps) {
  const results = useMemo(() => searchFoods(catalog.index, query, usage), [catalog, query, usage]);
  if (results.length === 0) return <p className="empty">No food matches “{query.trim()}”.</p>;
  return <FoodList title="Results" foods={results} onChoose={onChoose} />;
}

type SuggestionsProps = { usage: UsageMap; catalog: Props["catalog"]; onChoose: (food: Food) => void };

function Suggestions({ usage, catalog, onChoose }: SuggestionsProps) {
  const { recent, frequent } = suggestFoods(usage);
  if (recent.length === 0) return <p className="empty">Foods you log will appear here, so you can add them again quickly.</p>;
  const current = (food: Food) => (typeof catalog === "string" ? food : (catalog.foods.get(food.ref) ?? food));
  return (
    <>
      <FoodList title="Recent" foods={recent.map(current)} onChoose={onChoose} />
      {frequent.length > 0 && <FoodList title="Logged often" foods={frequent.map(current)} onChoose={onChoose} />}
    </>
  );
}

function FoodList({ title, foods, onChoose }: { title: string; foods: Food[]; onChoose: (food: Food) => void }) {
  return (
    <section>
      <div className="list-heading">
        <h2>{title}</h2>
        <span className="muted">per 100 g or ml</span>
      </div>
      <ul className="food-list" aria-label={title}>
        {foods.map((food) => (
          <li key={food.ref}>
            <button type="button" className="food-row" onClick={() => onChoose(food)}>
              <span className="food-text">
                <span className="food-name" lang="cs">
                  {food.name}
                </span>
                {food.brand && (
                  <span className="muted" lang="cs">
                    {food.brand}
                  </span>
                )}
              </span>
              <span className="food-kcal">
                <strong>{formatKcal(food.per100.kcal)}</strong> kcal
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
