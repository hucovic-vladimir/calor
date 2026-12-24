import { AmountForm } from "../components/AmountForm.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import type { Catalog } from "../foods/catalog.ts";
import type { UsageMap } from "../foods/usage.ts";
import { goToToday, path } from "../router.ts";
import { addEntry } from "../storage/index.ts";

type Props = {
  foodRef: string;
  /** null means today. */
  day: string | null;
  dayLabel: string | null;
  catalog: Catalog | "loading" | "failed";
  usage: UsageMap | undefined;
};

/** Second step of adding: how much of the chosen food. */
export function LogFood({ foodRef, day, dayLabel, catalog, usage }: Props) {
  const loading = catalog === "loading" || !usage;
  const previous = usage?.get(foodRef);
  const food = (typeof catalog === "string" ? undefined : catalog.foods.get(foodRef)) ?? previous?.food;

  return (
    <>
      <ScreenHeader title="Add food" detail={dayLabel} back={path("/add", { day })} />
      <main>
        {loading ? null : food ? (
          <AmountForm
            name={food.name}
            brand={food.brand}
            per100={food.per100}
            initialAmount={previous?.lastAmount ?? 100}
            submitLabel="Save"
            onSubmit={async (amount) => {
              await addEntry(food, amount, day);
              goToToday(path("/", { day }));
            }}
          />
        ) : (
          <p className="empty">This food is no longer in the list. Go back and search for it again.</p>
        )}
      </main>
    </>
  );
}
