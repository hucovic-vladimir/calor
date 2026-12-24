import { useCallback, useEffect, useState } from "react";
import { formatDay, isDay, useToday } from "./dates.ts";
import { useCatalog } from "./foods/catalog.ts";
import { useLocation } from "./router.ts";
import { AddFood } from "./screens/AddFood.tsx";
import { EditEntry } from "./screens/EditEntry.tsx";
import { EditFood, NewFood } from "./screens/FoodForm.tsx";
import { History } from "./screens/History.tsx";
import { LogFood } from "./screens/LogFood.tsx";
import { MyFoods } from "./screens/MyFoods.tsx";
import { Settings } from "./screens/Settings.tsx";
import { Today } from "./screens/Today.tsx";
import { restoreEntry, restoreUserFood, useFoodUsage, useGoals, useUserFoods } from "./storage/index.ts";

const UNDO_SECONDS = 10;
const TABS = ["/", "/history", "/settings"];

type Deleted = { name: string; restore: () => Promise<void> };

export function App() {
  const url = useLocation();
  const today = useToday();
  const usage = useFoodUsage();
  const goals = useGoals();
  const userFoods = useUserFoods();
  const catalog = useCatalog(userFoods);
  // Kept here so that going back from a food returns to the same results.
  const [query, setQuery] = useState("");
  const [deleted, setDeleted] = useState<Deleted | null>(null);
  const clearDeleted = useCallback(() => setDeleted(null), []);

  const onTab = TABS.includes(url.pathname);
  useEffect(() => {
    if (onTab) setQuery("");
  }, [onTab]);

  const param = (name: string) => url.searchParams.get(name);
  const dayParam = param("day");
  // null means "today", so an entry saved after midnight lands on the new day.
  const day = isDay(dayParam) && dayParam !== today ? dayParam : null;
  const dayLabel = day && `For ${formatDay(day)}`;

  function screen() {
    switch (url.pathname) {
      case "/add": {
        const foodRef = param("food");
        if (foodRef) return <LogFood key={foodRef} {...{ foodRef, day, dayLabel, catalog, usage }} />;
        return <AddFood {...{ day, dayLabel, query, catalog, usage }} onQueryChange={setQuery} />;
      }
      case "/entry":
        return (
          <EditEntry
            id={param("id") ?? ""}
            onDeleted={(entry) => setDeleted({ name: entry.name, restore: () => restoreEntry(entry) })}
          />
        );
      case "/food": {
        const id = param("id");
        if (id === null) return <NewFood name={param("name") ?? ""} day={day} dayLabel={dayLabel} />;
        if (!userFoods) return null;
        return (
          <EditFood
            food={userFoods.find((food) => food.id === id)}
            onDeleted={(food) => setDeleted({ name: food.name, restore: () => restoreUserFood(food) })}
          />
        );
      }
      case "/my-foods":
        return <MyFoods userFoods={userFoods} />;
      case "/history":
        return <History today={today} range={param("days")} goals={goals} />;
      case "/settings":
        return <Settings {...{ goals, userFoods, catalog }} />;
      default:
        return <Today day={day ?? today} today={today} goals={goals} />;
    }
  }

  return (
    <div className="app">
      {screen()}
      <UndoDelete deleted={deleted} onDone={clearDeleted} />
    </div>
  );
}

function UndoDelete({ deleted, onDone }: { deleted: Deleted | null; onDone: () => void }) {
  useEffect(() => {
    if (!deleted) return;
    const timer = setTimeout(onDone, UNDO_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [deleted, onDone]);

  // The status element always exists, so screen readers announce what appears in it.
  return (
    <div className="toast-area" role="status">
      {deleted && (
        <div className="toast">
          <span>
            Deleted <span lang="cs">{deleted.name}</span>
          </span>
          <button
            type="button"
            onClick={async () => {
              await deleted.restore();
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
