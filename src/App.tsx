import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Toast } from "./components/Toast.tsx";
import { formatDay, isDay, useToday } from "./dates.ts";
import { parseBarcode } from "./foods/barcode.ts";
import { useCatalog } from "./foods/catalog.ts";
import { dismissReady, dismissUpdate, installUpdate, useOffline } from "./offline.ts";
import { useLocation } from "./router.ts";
import { AddFood } from "./screens/AddFood.tsx";
import { EditEntry } from "./screens/EditEntry.tsx";
import { EditFood, NewFood } from "./screens/FoodForm.tsx";
import { GoalPlan } from "./screens/GoalPlan.tsx";
import { History } from "./screens/History.tsx";
import { LogFood } from "./screens/LogFood.tsx";
import { MyFoods } from "./screens/MyFoods.tsx";
import { Scan, type ScannedProduct } from "./screens/Scan.tsx";
import { Settings } from "./screens/Settings.tsx";
import { Today } from "./screens/Today.tsx";
import {
  importData,
  restoreEntry,
  restoreUserFood,
  saveGoalPlan,
  useFoodUsage,
  useGoalPlan,
  useGoals,
  useUserFoods,
} from "./storage/index.ts";

const UNDO_SECONDS = 10;
const TABS = ["/", "/history", "/settings"];

type Undoable = { id: number; message: ReactNode; undo: () => Promise<void> };

export function App() {
  const url = useLocation();
  const today = useToday();
  const usage = useFoodUsage();
  const goals = useGoals();
  const goalPlan = useGoalPlan();
  const userFoods = useUserFoods();
  const catalog = useCatalog(userFoods);
  const offline = useOffline();
  // Kept here so that going back from a food returns to the same results.
  const [query, setQuery] = useState("");
  // Not looked up again if the form is reloaded: one scan is one request.
  const [scanned, setScanned] = useState<ScannedProduct | null>(null);
  const [undoable, setUndoable] = useState<Undoable | null>(null);
  const clearUndoable = useCallback(() => setUndoable(null), []);

  // Nothing unsaved is on a tab screen. Goals are saved as they are typed.
  const onTab = TABS.includes(url.pathname);
  useEffect(() => {
    if (onTab) setQuery("");
  }, [onTab]);
  useEffect(() => {
    if (offline.reloadNeeded && onTab && !undoable) window.location.reload();
  }, [offline.reloadNeeded, onTab, undoable]);

  // A new id for each one restarts the countdown.
  const offerUndo = (message: ReactNode, undo: () => Promise<void>) =>
    setUndoable((current) => ({ id: (current?.id ?? 0) + 1, message, undo }));
  const deletedMessage = (name: string) => (
    <>
      Deleted <span lang="cs">{name}</span>
    </>
  );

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
      case "/scan":
        return <Scan {...{ day, dayLabel, catalog, userFoods }} onLookedUp={setScanned} />;
      case "/entry":
        return (
          <EditEntry
            id={param("id") ?? ""}
            catalog={catalog}
            onDeleted={(entry) => offerUndo(deletedMessage(entry.name), () => restoreEntry(entry))}
          />
        );
      case "/food": {
        const id = param("id");
        if (id === null) {
          const code = parseBarcode(param("code") ?? "");
          const lookup = scanned && scanned.code === code ? scanned.result : null;
          return <NewFood name={param("name") ?? ""} {...{ code, lookup, day, dayLabel }} />;
        }
        if (!userFoods) return null;
        return (
          <EditFood
            food={userFoods.find((food) => food.id === id)}
            onDeleted={(food) => offerUndo(deletedMessage(food.name), () => restoreUserFood(food))}
          />
        );
      }
      case "/my-foods":
        return <MyFoods userFoods={userFoods} />;
      case "/goal-plan":
        if (!goals || goalPlan === undefined) return null;
        return (
          <GoalPlan
            {...{ today, goals }}
            saved={goalPlan}
            onSaved={(previous) => offerUndo("Goals updated", () => saveGoalPlan(previous.plan, previous.goals))}
          />
        );
      case "/history":
        return <History today={today} range={param("days")} goals={goals} />;
      case "/settings":
        return (
          <Settings
            {...{ goals, goalPlan, userFoods, catalog }}
            onImported={(message, previous) => offerUndo(message, () => importData(previous, "replace"))}
          />
        );
      default:
        return <Today day={day ?? today} today={today} goals={goals} foods={catalog.foods} />;
    }
  }

  return (
    <div className="app">
      {screen()}
      {/* Always present, so screen readers announce what appears in it. */}
      <div className="toast-area" role="status">
        {undoable && (
          <Toast
            key={undoable.id}
            seconds={UNDO_SECONDS}
            onTimeout={clearUndoable}
            actions={[{ label: "Undo", onClick: () => void undoable.undo().then(clearUndoable) }]}
          >
            {undoable.message}
          </Toast>
        )}
        {offline.justReady && (
          <Toast seconds={6} onTimeout={dismissReady}>
            Ready to use offline
          </Toast>
        )}
        {/* Only where nothing is being entered, because updating reloads the app. */}
        {offline.updateAvailable && onTab && (
          <Toast
            actions={[
              { label: "Later", onClick: dismissUpdate },
              { label: "Update", onClick: installUpdate },
            ]}
          >
            New version available
          </Toast>
        )}
      </div>
    </div>
  );
}
