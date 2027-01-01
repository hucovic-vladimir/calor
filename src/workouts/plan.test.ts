import { describe, expect, it } from "vitest";
import type { Place, PlanAnswers, PlannedExercise, WorkoutPlan } from "../types.ts";
import { ALL_EQUIPMENT, PRESETS } from "./equipment.ts";
import { ALL_MUSCLES, type Exercise } from "./exercise.ts";
import { findExercise } from "./exercises.ts";
import {
  countSets,
  estimateMinutes,
  exercisesFor,
  findGaps,
  MAX_SETS_PER_WORKOUT,
  planWorkouts,
  setsOn,
  weeklyTargets,
} from "./plan.ts";
import { canDo } from "./weights.ts";

const preset = (id: string, change: Partial<Place> = {}): Place => ({
  id,
  name: id,
  createdAt: "",
  updatedAt: "",
  ...structuredClone(PRESETS.find((item) => item.id === id)!.setup),
  ...change,
});
const SMALL = preset("home", { id: "small", equipment: ["dumbbells", "chair"], dumbbells: [2, 4, 6, 8, 10] });
const BARBELL = preset("nothing", {
  id: "barbell",
  equipment: ["barbell", "plates", "rack", "flat-bench", "pull-up-bar"],
  bars: { barbell: 20 },
  plates: [20, 10, 5, 2.5, 1.25].map((kg) => ({ kg, count: 2 })),
});
const PLACES = [preset("gym"), preset("home"), preset("bands"), preset("nothing"), SMALL, BARBELL];

const WEEKDAYS = [[1], [1, 4], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 5, 6], [1, 2, 3, 4, 5, 6]];

function answers(placeId: string, dayCount: number, minutes: number, change: Partial<PlanAnswers> = {}): PlanAnswers {
  const days = WEEKDAYS[dayCount - 1]!.map((weekday) => ({ weekday, placeId }));
  return { goal: "gain", experience: "some", days, minutes, focus: [], easyOn: [], pairs: minutes <= 45, cardio: [], ...change };
}
const plan = (input: PlanAnswers, hidden?: string[]) => planWorkouts(input, PLACES, hidden);
const exercisesOf = (planned: PlannedExercise[]): Exercise[] => planned.map(({ exerciseId }) => findExercise(exerciseId)!);
const setsIn = (workouts: { exercises: PlannedExercise[] }[]) => countSets(workouts.flatMap(({ exercises }) => exercises));

/** Many different answers, always the same ones. `PLAN_TEST_STEP=1` tries all of them. */
function* manyAnswers(): Generator<PlanAnswers> {
  const step = Number(process.env.PLAN_TEST_STEP ?? 59);
  let index = 0;
  for (const goal of ["lose", "gain", "recomposition", "strength", "fit"] as const)
    for (const experience of ["new", "some", "long"] as const)
      for (const dayCount of [1, 2, 3, 4, 5, 6])
        for (const minutes of [20, 30, 45, 60, 90])
          for (const { id } of PLACES)
            for (const pairs of [true, false])
              for (const focus of [[], ["legs"], ["arms", "chest", "core"], ["shoulders", "glutes", "calves"]])
                for (const easyOn of [[], ["knees"], ["lowerBack", "shoulders"], ["knees", "lowerBack", "shoulders", "wrists"]])
                  if (index++ % step === 0) yield answers(id, dayCount, minutes, { goal, experience, pairs, focus, easyOn });
}

describe("a plan for many different answers", () => {
  it("always keeps to the rules", () => {
    let count = 0;
    for (const input of manyAnswers()) {
      count++;
      const workouts = plan(input);
      const about = JSON.stringify(input);
      const place = PLACES.find(({ id }) => id === input.days[0]!.placeId)!;
      expect(workouts.map(({ weekday }) => weekday), about).toEqual(input.days.map(({ weekday }) => weekday));
      for (const { exercises } of workouts) {
        const used = exercisesOf(exercises);
        expect(used.length, about).toBeGreaterThan(0);
        expect(new Set(used).size, about).toBe(used.length);
        expect(estimateMinutes(exercises), about).toBeLessThanOrEqual(input.minutes);
        for (const exercise of used) {
          expect(canDo(exercise, place), `${exercise.id} ${about}`).toBe(true);
          expect(exercise.hardOn?.some((joint) => input.easyOn.includes(joint)) ?? false, `${exercise.id} ${about}`).toBe(false);
        }
        const direct = exercises.map((item) => ({ ...item, exercise: findExercise(item.exerciseId)! }));
        for (const muscle of ALL_MUSCLES) {
          const sets = direct.filter(({ exercise }) => exercise.muscles.includes(muscle)).reduce((sum, item) => sum + item.sets, 0);
          expect(sets, `${muscle} ${about}`).toBeLessThanOrEqual(MAX_SETS_PER_WORKOUT);
        }
        for (const { sets, range } of exercises) {
          expect(sets, about).toBeGreaterThanOrEqual(1);
          expect(sets, about).toBeLessThanOrEqual(4);
          expect(range[0], about).toBeLessThan(range[1]);
        }
        // Pairs are next to each other, and never three in a row.
        exercises.forEach(({ paired }, index) => {
          if (!paired) return;
          expect(input.pairs, about).toBe(true);
          expect(exercises[index + 1], about).toBeDefined();
          expect(exercises[index + 1]!.paired, about).toBeUndefined();
        });
      }
    }
    expect(count).toBeGreaterThan(700);
  }, 600_000);
});

describe("weekly sets", () => {
  it("reach the target in a gym with enough time", () => {
    for (const goal of ["gain", "lose", "fit", "strength", "recomposition"] as const) {
      for (const dayCount of [3, 4, 5]) {
        const input = answers("gym", dayCount, 75, { goal });
        const sets = setsIn(plan(input));
        const targets = weeklyTargets(input);
        for (const muscle of ALL_MUSCLES) expect(sets[muscle], `${goal} ${dayCount} ${muscle}`).toBeGreaterThanOrEqual(targets[muscle] - 2);
        expect(findGaps(plan(input), input, PLACES)).toEqual([]);
      }
    }
  });

  it("are spread evenly over the days", () => {
    for (const placeId of ["gym", "home"]) {
      const minutes = plan(answers(placeId, 3, 60, { goal: "fit" })).map(({ exercises }) => estimateMinutes(exercises));
      expect(Math.max(...minutes) - Math.min(...minutes), `${placeId} ${minutes}`).toBeLessThanOrEqual(12);
    }
  });

  it("go to focus areas first", () => {
    const sets = (focus: string[]) => setsIn(plan(answers("gym", 3, 60, { focus })));
    expect(sets(["arms"]).biceps).toBeGreaterThan(sets([]).biceps + 2);
    // Squats and hinges train them a lot already, so only the target counts.
    expect(sets(["glutes"]).glutes).toBeGreaterThanOrEqual(weeklyTargets(answers("gym", 3, 60, { focus: ["glutes"] })).glutes);
    expect(sets(["chest"]).chest).toBeGreaterThan(sets([]).chest + 2);
  });

  it("say when there is too little time", () => {
    const input = answers("gym", 1, 20);
    expect(findGaps(plan(input), input, PLACES)).toContainEqual(expect.objectContaining({ muscle: "core", reason: "time" }));
  });

  it("say when there is no exercise for a muscle", () => {
    const input = answers("nothing", 3, 60, { easyOn: ["wrists"] });
    const hidden = exercisesFor("calf", PLACES[3]!, input).map(({ id }) => id);
    expect(findGaps(plan(input, hidden), input, PLACES, hidden)).toContainEqual({ muscle: "calves", sets: 0, reason: "equipment" });
  });

  it("count as half for muscles that only help", () => {
    const sets = countSets([{ exerciseId: "bench-press", sets: 4 }]);
    expect(sets).toMatchObject({ chest: 4, triceps: 2, shoulders: 2, back: 0 });
  });
});

describe("the exercises", () => {
  const names = (input: PlanAnswers) => plan(input).map(({ exercises }) => exercises.map(({ exerciseId }) => exerciseId));

  it("are the same for the same answers", () => {
    expect(plan(answers("gym", 4, 60))).toEqual(plan(answers("gym", 4, 60)));
  });

  it("start with the big lifts, at least twice a week, for strength", () => {
    const days = plan(answers("gym", 3, 75, { goal: "strength" }));
    for (const id of ["barbell-squat", "bench-press"]) {
      const times = days.filter(({ exercises }) => exercises.slice(0, 2).some(({ exerciseId }) => exerciseId === id));
      expect(times.length, id).toBe(2);
    }
    expect(days[0]!.exercises[0]).toMatchObject({ range: [3, 6], restSeconds: 180 });
  });

  it("start with simpler ones for beginners", () => {
    const used = names(answers("gym", 3, 60, { experience: "new" })).flat().map((id) => findExercise(id)!);
    expect(used.filter(({ level }) => level > 1)).toEqual([]);
  });

  it("take more repetitions when all weights are light", () => {
    const light = preset("home", { dumbbells: [2, 4] });
    const [workout] = planWorkouts(answers("home", 1, 60), [light]);
    const weighted = workout!.exercises.filter(({ exerciseId }) => exerciseId === "dumbbell-romanian-deadlift");
    expect(weighted).toEqual([expect.objectContaining({ range: [12, 30] })]);
  });

  it("leave out what the user has hidden", () => {
    expect(names(answers("gym", 3, 60)).flat()).toContain("barbell-squat");
    expect(plan(answers("gym", 3, 60), ["barbell-squat"]).flatMap(({ exercises }) => exercises.map(({ exerciseId }) => exerciseId))).not.toContain(
      "barbell-squat",
    );
  });

  it("only use what the place of that day has", () => {
    const days = [
      { weekday: 1, placeId: "gym" },
      { weekday: 3, placeId: "nothing" },
      { weekday: 5, placeId: "gym" },
    ];
    const [, home] = plan(answers("gym", 3, 60, { days }));
    for (const exercise of exercisesOf(home!.exercises)) expect(exercise.needs.some((set) => set.every((id) => id === "chair")), exercise.id).toBe(true);
  });

  it("repeat one with weights before something makeshift", () => {
    const ids = names(answers("barbell", 3, 60, { goal: "strength" })).flat();
    expect(ids).toContain("barbell-curl");
    expect(ids).not.toContain("towel-curl");
  });

  it("never mix an easy and a hard version of the same one", () => {
    for (const input of [answers("nothing", 3, 60), answers("small", 3, 60), answers("nothing", 4, 60, { experience: "new" })]) {
      for (const day of names(input)) for (const id of day) expect(day, id).not.toContain(findExercise(id)!.harder ?? "none");
    }
  });
});

it("gives beginners two sets in the first two weeks", () => {
  const exercise: PlannedExercise = { exerciseId: "leg-press", sets: 4, range: [8, 12], restSeconds: 90 };
  const of = (experience: PlanAnswers["experience"]): WorkoutPlan => ({
    answers: answers("gym", 3, 60, { experience }),
    workouts: [],
    hidden: [],
    startDay: "2027-01-04",
    daysFrom: "2027-01-04",
    updatedAt: "",
  });
  expect(setsOn(exercise, of("new"), "2027-01-17")).toBe(2);
  expect(setsOn(exercise, of("new"), "2027-01-18")).toBe(4);
  expect(setsOn(exercise, of("some"), "2027-01-04")).toBe(4);
});

it("knows every piece of equipment in the presets", () => {
  for (const { setup } of PRESETS) for (const id of setup.equipment) expect(ALL_EQUIPMENT).toContain(id);
});
