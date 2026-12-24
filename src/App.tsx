import { useCallback, useEffect, useState } from "react";
import { formatDay, isDay, useToday } from "./dates.ts";
import { loadCatalog, type Catalog } from "./foods/catalog.ts";
import { openScreen, path, useLocation } from "./router.ts";
import { AddFood } from "./screens/AddFood.tsx";
import { EditEntry } from "./screens/EditEntry.tsx";
import { LogFood } from "./screens/LogFood.tsx";
import { Today } from "./screens/Today.tsx";
import { restoreEntry, useFoodUsage } from "./storage/index.ts";
import type { LogEntry } from "./types.ts";

const UNDO_SECONDS = 10;

export function App() {
  const url = useLocation();
  const today = useToday();
  const usage = useFoodUsage();
  const [catalog, retryCatalog] = useCatalog();
  // Kept here so that going back from a food returns to the same results.
  const [query, setQuery] = useState("");
  const [deleted, setDeleted] = useState<LogEntry | null>(null);
  const clearDeleted = useCallback(() => setDeleted(null), []);

  const dayParam = url.searchParams.get("day");
  // null means "today", so an entry saved after midnight lands on the new day.
  const day = isDay(dayParam) && dayParam !== today ? dayParam : null;
  const dayLabel = day && `For ${formatDay(day)}`;

  function screen() {
    if (url.pathname === "/add") {
      const foodRef = url.searchParams.get("food");
      if (foodRef) return <LogFood key={foodRef} {...{ foodRef, day, dayLabel, catalog, usage }} />;
      return (
        <AddFood {...{ day, dayLabel, query, catalog, usage }} onQueryChange={setQuery} onRetry={retryCatalog} />
      );
    }
    if (url.pathname === "/entry") {
      return <EditEntry id={url.searchParams.get("id") ?? ""} onDeleted={setDeleted} />;
    }
    return (
      <Today
        day={day ?? today}
        today={today}
        onAdd={() => {
          setQuery("");
          openScreen(path("/add", { day }));
        }}
      />
    );
  }

  return (
    <div className="app">
      {screen()}
      <UndoDelete entry={deleted} onDone={clearDeleted} />
    </div>
  );
}

function useCatalog(): [Catalog | "loading" | "failed", () => void] {
  const [catalog, setCatalog] = useState<Catalog | "loading" | "failed">("loading");
  const load = useCallback(() => {
    setCatalog("loading");
    loadCatalog().then(setCatalog, () => setCatalog("failed"));
  }, []);
  useEffect(load, [load]);
  return [catalog, load];
}

function UndoDelete({ entry, onDone }: { entry: LogEntry | null; onDone: () => void }) {
  useEffect(() => {
    if (!entry) return;
    const timer = setTimeout(onDone, UNDO_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [entry, onDone]);

  // The status element always exists, so screen readers announce what appears in it.
  return (
    <div className="toast-area" role="status">
      {entry && (
        <div className="toast">
          <span>
            Deleted <span lang="cs">{entry.name}</span>
          </span>
          <button
            type="button"
            onClick={async () => {
              await restoreEntry(entry);
              onDone();
            }}
          >
            Undo
          </button>
        </div>
      )}
    </div>
  );
}
