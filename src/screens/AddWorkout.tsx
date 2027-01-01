import { useState } from "react";
import { Choice } from "../components/Choice.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { path, replaceScreen } from "../router.ts";
import { addWorkout, type WorkoutRecords } from "../storage/index.ts";
import { startEmpty } from "../workouts/log.ts";

/** Logging something that isn't in the plan. */
export function AddWorkout({ records }: { records: WorkoutRecords }) {
  const { places, workouts } = records;
  const [placeId, setPlaceId] = useState(places[0]?.id ?? null);
  const [failed, setFailed] = useState(false);
  const active = workouts.find(({ finishedAt }) => finishedAt === null);

  async function start() {
    try {
      const workout = startEmpty(placeId, new Date());
      await addWorkout(workout);
      replaceScreen(path("/workout", { id: workout.id }));
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      <ScreenHeader title="Add workout" back="/workouts" />
      <main className="form plan-form">
        <section className="card" aria-labelledby="cardio-heading">
          <h2 id="cardio-heading">Cardio</h2>
          <p className="muted">Log a run, a bike ride or something else that you've done.</p>
          <button type="button" className="secondary" onClick={() => replaceScreen(path("/cardio"))}>
            Log cardio
          </button>
        </section>
        <section className="card" aria-labelledby="own-heading">
          <h2 id="own-heading">Strength training of your own</h2>
          {active ? (
            <>
              <p>Finish {active.name} first.</p>
              <button type="button" className="secondary" onClick={() => replaceScreen(path("/workout", { id: active.id }))}>
                Open it
              </button>
            </>
          ) : (
            <>
              <p className="muted">It starts empty, and you add exercises as you go.</p>
              {places.length > 1 && (
                <Choice
                  label="Where?"
                  options={places.map(({ id, name }) => ({ value: id as string, label: name }))}
                  value={placeId}
                  onChange={setPlaceId}
                />
              )}
              <button type="button" className="primary" onClick={start}>
                Start
              </button>
            </>
          )}
        </section>
        {failed && (
          <p className="error" role="alert">
            This couldn't be saved on your device. Try again.
          </p>
        )}
      </main>
    </>
  );
}
