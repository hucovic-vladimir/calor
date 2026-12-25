import { AmountForm } from "../components/AmountForm.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import type { Catalog } from "../foods/catalog.ts";
import { closeToTab } from "../router.ts";
import { deleteEntry, updateEntryAmount, useEntry } from "../storage/index.ts";
import type { LogEntry } from "../types.ts";

type Props = { id: string; catalog: Catalog; onDeleted: (entry: LogEntry) => void };

export function EditEntry({ id, catalog, onDeleted }: Props) {
  const entry = useEntry(id);
  // Sizes and photos aren't stored with the entry, so they come from the food if it's still there.
  const listed = entry ? catalog.foods.get(entry.foodRef) : undefined;
  return (
    <>
      <ScreenHeader title="Edit entry" back="/" />
      <main>
        {entry === null && <p className="empty">This entry has been deleted.</p>}
        {entry && (
          <AmountForm
            food={{ ...entry, photo: listed?.photo, portions: listed?.unit === entry.unit ? listed?.portions : undefined }}
            initialAmount={entry.amount}
            onSubmit={async (amount) => {
              await updateEntryAmount(entry.id, amount);
              closeToTab("/");
            }}
          >
            <button
              type="button"
              className="secondary danger"
              onClick={async () => {
                await deleteEntry(entry.id);
                onDeleted(entry);
                closeToTab("/");
              }}
            >
              Delete entry
            </button>
          </AmountForm>
        )}
      </main>
    </>
  );
}
