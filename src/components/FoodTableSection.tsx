import { useRef, useState } from "react";
import { formatFullDate, localDay } from "../dates.ts";
import type { Catalog } from "../foods/catalog.ts";
import { FoodTableError, isReplaced, parseFoodTable, type FoodTable } from "../foods/nutridatabaze.ts";
import { saveFoodTable } from "../storage/index.ts";
import { ExternalLink } from "./ExternalLink.tsx";

type Props = {
  table: FoodTable | null | undefined;
  catalog: Catalog;
  /** Gets the table as it was before, for undoing the change. */
  onChanged: (message: string, previous: FoodTable | null) => void;
};

/** Adds the user's own copy of NutriDatabaze.cz, which the app isn't allowed to ship. */
export function FoodTableSection({ table, catalog, onChanged }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  if (table === undefined) return null;

  async function save(next: FoodTable | null, message: string, previous: FoodTable | null) {
    try {
      await saveFoodTable(next);
      onChanged(message, previous);
    } catch {
      setError("This couldn't be saved on your device. Try again.");
    }
  }

  async function add(file: File | undefined, previous: FoodTable | null) {
    setError(null);
    if (!file) return;
    let next: FoodTable;
    try {
      next = parseFoodTable(await file.arrayBuffer(), file.name, new Date());
    } catch (problem) {
      setError(problem instanceof FoodTableError ? problem.message : "This file couldn't be read. Nothing was changed.");
      return;
    }
    await save(next, "NutriDatabaze.cz added", previous);
  }

  const replaced = [...catalog.foods.values()].filter(isReplaced).length;
  return (
    <section aria-labelledby="food-table-heading">
      <h2 id="food-table-heading">NutriDatabaze.cz</h2>
      {table ? (
        <>
          <p data-testid="food-table">
            {table.foods.length.toLocaleString("en-GB")} foods{table.version && `, version ${table.version}`}, added{" "}
            {formatFullDate(localDay(new Date(table.addedAt)))}.
            {catalog.status === "ready" && ` ${replaced} of the app's own foods use its values.`}
          </p>
          <p className="muted">They are only on this device, and not part of an export.</p>
          <p className="muted" lang="cs">
            Na základě dat z <ExternalLink href="https://www.nutridatabaze.cz/">NutriDatabaze.cz</ExternalLink>
            {table.version && `, verze ${table.version}`}, ÚZEI, Praha
          </p>
        </>
      ) : (
        <p className="muted">
          The Czech food database has about 1,100 plain foods and dishes. The app can't include it, because its terms don't
          allow passing the data on. If you have{" "}
          <ExternalLink href="https://www.nutridatabaze.cz/data-ke-stazeni/">its export file</ExternalLink>, add it here. It
          stays on this device.
        </p>
      )}
      <div className="button-row">
        <button type="button" className="secondary" onClick={() => fileInput.current?.click()}>
          {table ? "Update file" : "Add file"}
        </button>
        {table && (
          <button
            type="button"
            className="secondary danger"
            onClick={() => {
              setError(null);
              void save(null, "NutriDatabaze.cz removed", table);
            }}
          >
            Remove
          </button>
        )}
        <input
          ref={fileInput}
          type="file"
          accept=".csv,text/csv"
          aria-label="Choose the NutriDatabaze.cz file"
          hidden
          onChange={(event) => {
            void add(event.currentTarget.files?.[0], table);
            event.currentTarget.value = ""; // So the same file can be chosen again.
          }}
        />
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
