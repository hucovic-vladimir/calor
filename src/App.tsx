import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { PreviousGoals } from "./components/GoalNote.tsx";
import { Toast } from "./components/Toast.tsx";
import { formatDay, isDay, useToday } from "./dates.ts";
import { parseBarcode } from "./foods/barcode.ts";
import { useCatalog } from "./foods/catalog.ts";
import { measure } from "./goals/measure.ts";
import { useKeepRemindersCurrent } from "./habits/reminder-sync.ts";
import { sumKcalByDay } from "./history.ts";
import { dismissReady, dismissUpdate, installUpdate, useOffline } from "./offline.ts";
import { openTab, useLocation } from "./router.ts";
import { AddFood } from "./screens/AddFood.tsx";
import { AddWorkout } from "./screens/AddWorkout.tsx";
import { Cardio } from "./screens/Cardio.tsx";
import { EditEntry } from "./screens/EditEntry.tsx";
import { Exercise } from "./screens/Exercise.tsx";
import { AllExercises, findSwap, SwapExercise } from "./screens/Exercises.tsx";
import { EditFood, NewFood } from "./screens/FoodForm.tsx";
import { GoalPlan } from "./screens/GoalPlan.tsx";
import { Habit } from "./screens/Habit.tsx";
import { HabitForm } from "./screens/HabitForm.tsx";
import { Habits } from "./screens/Habits.tsx";
import { History } from "./screens/History.tsx";
import { LogFood } from "./screens/LogFood.tsx";
import { MyFoods } from "./screens/MyFoods.tsx";
import { PlannedWorkout } from "./screens/PlannedWorkout.tsx";
import { Scan, type ScannedProduct } from "./screens/Scan.tsx";
import { Settings } from "./screens/Settings.tsx";
import { Today } from "./screens/Today.tsx";
import { Weight } from "./screens/Weight.tsx";
import { WorkoutLog } from "./screens/WorkoutLog.tsx";
import { WorkoutPlan } from "./screens/WorkoutPlan.tsx";
import { Workouts } from "./screens/Workouts.tsx";
import {
  importData,
  restoreEntry,
  restoreHabit,
  restoreHabitCheck,
  restoreUserFood,
  restoreWeighIn,
  saveFoodTable,
  saveGoalPlan,
  useFoodTable,
  useFoodUsage,
  useGoalRecords,
  useGoals,
  useHabitRecords,
  useReminderDevice,
  useUserFoods,
  useWorkoutRecords,
} from "./storage/index.ts";
import { trainingDays } from "./workouts/week.ts";

const UNDO_SECONDS = 10;
const TABS = ["/", "/habits", "/workouts", "/history", "/settings"];

type Undoable = { id: number; message: ReactNode; undo: () => Promise<void> };

export function App() {
  const url = useLocation();
  const today = useToday();
  const usage = useFoodUsage();
  const goals = useGoals();
  const goalRecords = useGoalRecords(today);
  const { plan: goalPlan, weighIns } = goalRecords ?? {};
  const measured = useMemo(() => {
    if (!goalRecords) return undefined;
    const { plan, weighIns, entries } = goalRecords;
    return plan && measure(plan, weighIns, sumKcalByDay(entries), today);
  }, [goalRecords, today]);
  const habitRecords = useHabitRecords();
  useKeepRemindersCurrent(useReminderDevice(), habitRecords);
  const workoutRecords = useWorkoutRecords();
  const userFoods = useUserFoods();
  const foodTable = useFoodTable();
  const catalog = useCatalog(userFoods, foodTable);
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

  // A tap on a reminder, see public/push-worker.js. It never closes a form.
  useEffect(() => {
    const open = ({ data }: MessageEvent) => {
      if (data === "open-habits" && onTab) openTab("/habits");
    };
    navigator.serviceWorker?.addEventListener("message", open);
    return () => navigator.serviceWorker?.removeEventListener("message", open);
  }, [onTab]);

  // A new id for each one restarts the countdown.
  const offerUndo = (message: ReactNode, undo: () => Promise<void>) =>
    setUndoable((current) => ({ id: (current?.id ?? 0) + 1, message, undo }));
  const offerGoalsUndo = ({ plan, goals }: PreviousGoals) => offerUndo("Goals updated", () => saveGoalPlan(plan, goals));
  const deletedMessage = (name: string) => (
    <>
      Deleted <span lang="cs">{name}</span>
    </>
  );

  const param = (name: string) => url.searchParams.get(name);
  const numberParam = (name: string) => (param(name) === null ? null : Number(param(name)));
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
        if (!goals || goalPlan === undefined || !weighIns || measured === undefined) return null;
        return (
          <GoalPlan
            {...{ today, goals, weighIns, measured }}
            saved={goalPlan}
            useMeasured={param("use") === "measured"}
            withTraining={param("training") === "yes"}
            onSaved={offerGoalsUndo}
          />
        );
      case "/weight": {
        if (!weighIns || measured === undefined) return null;
        const past = day && day < today ? day : null;
        return (
          <Weight
            day={past}
            dayLabel={past && formatDay(past)}
            {...{ today, weighIns, measured }}
            onDeleted={(weighIn) => offerUndo("Weight deleted", () => restoreWeighIn(weighIn))}
          />
        );
      }
      case "/habits":
        return (
          <Habits
            day={day && day < today ? day : today}
            {...{ today }}
            records={habitRecords}
            onUnchecked={({ name }, check) => offerUndo(`Unchecked ${name}`, () => restoreHabitCheck(check))}
          />
        );
      case "/habit":
        return habitRecords && <Habit id={param("id") ?? ""} {...{ today }} records={habitRecords} />;
      case "/habit-form": {
        const id = param("id");
        if (id === null) {
          if (param("follows") === null) return <HabitForm key="new" habit={undefined} />;
          if (!workoutRecords) return null;
          const { plan } = workoutRecords;
          return <HabitForm key="new" habit={undefined} trainingDays={plan ? trainingDays(plan) : undefined} />;
        }
        if (!habitRecords) return null;
        const habit = habitRecords.habits.find((item) => item.id === id);
        if (!habit) return <Habit {...{ id, today }} records={habitRecords} />;
        return (
          <HabitForm
            key={id}
            habit={habit}
            onDeleted={(checks) => offerUndo(`Deleted ${habit.name}`, () => restoreHabit(habit, checks))}
          />
        );
      }
      case "/workouts":
        return <Workouts {...{ today, goalPlan }} records={workoutRecords} habits={habitRecords?.habits} />;
      case "/workout-plan":
        if (!workoutRecords || goalPlan === undefined) return null;
        return (
          <WorkoutPlan
            {...{ today, goalPlan }}
            records={workoutRecords}
            step={param("step")}
            placeId={param("place")}
            isEdit={param("edit") !== null}
            onUndoable={offerUndo}
          />
        );
      case "/planned-workout":
        return workoutRecords && <PlannedWorkout weekday={Number(param("day"))} {...{ today }} records={workoutRecords} />;
      case "/add-workout":
        return workoutRecords && <AddWorkout records={workoutRecords} />;
      case "/cardio":
        return workoutRecords && <Cardio weekday={numberParam("day")} {...{ today }} records={workoutRecords} onUndoable={offerUndo} />;
      case "/workout": {
        const id = param("id") ?? "";
        return workoutRecords && <WorkoutLog key={id} {...{ id, today }} records={workoutRecords} onUndoable={offerUndo} />;
      }
      case "/exercise":
        return (
          workoutRecords && (
            <Exercise
              id={param("id") ?? ""}
              {...{ today }}
              records={workoutRecords}
              weekday={numberParam("day")}
              workoutId={param("workout")}
              index={numberParam("index")}
              onUndoable={offerUndo}
            />
          )
        );
      case "/exercises": {
        if (!workoutRecords) return null;
        const workoutId = param("workout");
        if (param("index") === null && param("swap") === null) {
          const workout = workoutRecords.workouts.find(({ id }) => id === workoutId);
          return <AllExercises records={workoutRecords} workout={workout} />;
        }
        const swap = findSwap(workoutRecords, {
          workoutId,
          index: numberParam("index") ?? 0,
          weekday: numberParam("day") ?? 0,
          exerciseId: param("swap"),
        });
        return swap ? <SwapExercise records={workoutRecords} {...swap} /> : <AllExercises records={workoutRecords} workout={undefined} />;
      }
      case "/history":
        return <History today={today} range={param("days")} {...{ goals, weighIns }} />;
      case "/settings":
        return (
          <Settings
            {...{ goals, goalPlan, userFoods, habitRecords, catalog, foodTable }}
            onImported={(message, previous) => offerUndo(message, () => importData(previous, "replace"))}
            onFoodTableChanged={(message, previous) => offerUndo(message, () => saveFoodTable(previous))}
          />
        );
      default:
        return (
          <Today
            day={day ?? today}
            {...{ today, goals, goalPlan, weighIns, measured }}
            foods={catalog.foods}
            onGoalsUpdated={offerGoalsUndo}
          />
        );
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
