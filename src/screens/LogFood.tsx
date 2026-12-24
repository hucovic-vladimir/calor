import { AmountForm } from "../components/AmountForm.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import type { Catalog } from "../foods/catalog.ts";
import type { UsageMap } from "../foods/usage.ts";
import { closeToTab, path } from "../router.ts";
import { addEntry } from "../storage/index.ts";

type Props = {
  foodRef: string;
  /** null means today. */
  day: string | null;
  dayLabel: string | null;
  catalog: Catalog;
  usage: UsageMap | undefined;
};

/** Second step of adding: how much of the chosen food. */
export function LogFood({ foodRef, day, dayLabel, catalog, usage }: Props) {
  const previous = usage?.get(foodRef);
  const food = catalog.foods.get(foodRef) ?? (catalog.status === "loading" ? undefined : previous?.food);
  // The user's own foods can arrive a moment after this screen opens, when one has just been added.
  const gone = !food && usage && catalog.status !== "loading" && !foodRef.startsWith("user:");

  return (
    <>
      <ScreenHeader title="Add food" detail={dayLabel} back={path("/add", { day })} />
      <main>
        {food && usage ? (
          <AmountForm
            name={food.name}
            brand={food.brand}
            per100={food.per100}
            initialAmount={previous?.lastAmount ?? 100}
            onSubmit={async (amount) => {
              await addEntry(food, amount, day);
              closeToTab(path("/", { day }));
            }}
          />
        ) : (
          gone && <p className="empty">This food is no longer in the list. Go back and search for it again.</p>
        )}
      </main>
    </>
  );
}
