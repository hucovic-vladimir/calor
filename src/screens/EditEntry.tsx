import { AmountForm } from "../components/AmountForm.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { closeToTab } from "../router.ts";
import { deleteEntry, updateEntryAmount, useEntry } from "../storage/index.ts";
import type { LogEntry } from "../types.ts";

export function EditEntry({ id, onDeleted }: { id: string; onDeleted: (entry: LogEntry) => void }) {
  const entry = useEntry(id);
  return (
    <>
      <ScreenHeader title="Edit entry" back="/" />
      <main>
        {entry === null && <p className="empty">This entry has been deleted.</p>}
        {entry && (
          <AmountForm
            name={entry.name}
            brand={entry.brand}
            per100={entry.per100}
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
