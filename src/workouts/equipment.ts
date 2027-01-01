import type { Place } from "../types.ts";

/** Ids are stored on the device, so they never change. */
export const EQUIPMENT = [
  {
    group: "Free weights",
    items: [
      { id: "dumbbells", label: "Dumbbells" },
      { id: "barbell", label: "Barbell" },
      { id: "ez-bar", label: "EZ curl bar" },
      { id: "trap-bar", label: "Trap bar (hex bar)" },
      { id: "plates", label: "Weight plates" },
      { id: "kettlebells", label: "Kettlebells" },
      { id: "medicine-ball", label: "Medicine ball" },
      { id: "sandbag", label: "Sandbag" },
      { id: "dip-belt", label: "Belt for hanging weights" },
      { id: "weight-vest", label: "Weight vest" },
      { id: "ankle-weights", label: "Ankle weights" },
    ],
  },
  {
    group: "Benches and racks",
    items: [
      { id: "flat-bench", label: "Flat bench" },
      { id: "incline-bench", label: "Adjustable bench" },
      { id: "rack", label: "Squat rack or power rack" },
      { id: "smith", label: "Smith machine" },
      { id: "landmine", label: "Landmine (bar in a floor joint)" },
      { id: "preacher-bench", label: "Preacher curl bench" },
      { id: "back-extension", label: "Back extension bench" },
      { id: "ab-bench", label: "Sit-up bench" },
    ],
  },
  {
    group: "Your own weight",
    items: [
      { id: "pull-up-bar", label: "Pull-up bar" },
      { id: "dip-bars", label: "Dip bars" },
      { id: "low-bar", label: "Low bar you can hang under" },
      { id: "rings", label: "Gymnastic rings" },
      { id: "suspension", label: "Suspension trainer (TRX)" },
      { id: "push-up-handles", label: "Push-up handles" },
      { id: "chair", label: "Sturdy chair or sofa" },
      { id: "box", label: "Box or step" },
      { id: "foot-anchor", label: "Something to hold your feet down" },
      { id: "ab-wheel", label: "Ab wheel" },
      { id: "exercise-ball", label: "Exercise ball" },
      { id: "sliders", label: "Sliders or small towels" },
    ],
  },
  {
    group: "Bands",
    items: [
      { id: "long-bands", label: "Long bands or tubes" },
      { id: "mini-bands", label: "Short loop bands" },
      { id: "band-anchor", label: "Door anchor or post for bands" },
    ],
  },
  {
    group: "Cables",
    items: [
      { id: "cable", label: "Cable machine, adjustable" },
      { id: "cable-crossover", label: "Two cables facing each other" },
      { id: "lat-pulldown", label: "Lat pulldown" },
      { id: "seated-row", label: "Seated cable row" },
    ],
  },
  {
    group: "Leg machines",
    items: [
      { id: "leg-press", label: "Leg press" },
      { id: "hack-squat", label: "Hack squat" },
      { id: "leg-extension", label: "Leg extension" },
      { id: "lying-leg-curl", label: "Lying leg curl" },
      { id: "seated-leg-curl", label: "Seated leg curl" },
      { id: "hip-thrust-machine", label: "Hip thrust or glute machine" },
      { id: "hip-abductor", label: "Hip abductor (knees out)" },
      { id: "standing-calf", label: "Standing calf raise" },
      { id: "seated-calf", label: "Seated calf raise" },
    ],
  },
  {
    group: "Upper body machines",
    items: [
      { id: "chest-press", label: "Chest press" },
      { id: "incline-press", label: "Incline chest press" },
      { id: "chest-fly", label: "Chest fly (pec deck)" },
      { id: "reverse-fly", label: "Reverse fly" },
      { id: "shoulder-press", label: "Shoulder press" },
      { id: "lateral-raise", label: "Lateral raise" },
      { id: "row-machine", label: "Row" },
      { id: "t-bar", label: "T-bar row" },
      { id: "assisted-pull-up", label: "Assisted pull-up and dip" },
      { id: "pullover", label: "Pullover" },
      { id: "biceps-machine", label: "Biceps curl" },
      { id: "triceps-machine", label: "Triceps extension or dip" },
      { id: "ab-machine", label: "Ab crunch" },
    ],
  },
  {
    group: "Cardio",
    items: [
      { id: "treadmill", label: "Treadmill" },
      { id: "exercise-bike", label: "Exercise bike" },
      { id: "bike", label: "Bicycle" },
      { id: "elliptical", label: "Elliptical" },
      { id: "rower", label: "Rowing machine" },
      { id: "stair-climber", label: "Stair climber" },
      { id: "ski-erg", label: "Ski machine" },
      { id: "air-bike", label: "Air bike" },
      { id: "jump-rope", label: "Jump rope" },
      { id: "pool", label: "Swimming pool" },
    ],
  },
] as const;

export type EquipmentId = (typeof EQUIPMENT)[number]["items"][number]["id"];

export const ALL_EQUIPMENT: EquipmentId[] = EQUIPMENT.flatMap(({ items }) => items.map(({ id }) => id));

/** What an empty bar usually weighs, in kg. */
export const BARS = { barbell: 20, "ez-bar": 10, "trap-bar": 25 };
export type BarId = keyof typeof BARS;
export const isBar = (id: string): id is BarId => Object.hasOwn(BARS, id);

/** Weights to choose from, in kg. */
export const PLATE_SIZES = [0.5, 1, 1.25, 2, 2.5, 5, 10, 15, 20, 25];
export const DUMBBELL_SIZES = [
  ...range(1, 10, 1),
  ...[12, 12.5, 14, 15, 16, 17.5, 18, 20, 22, 22.5, 24, 25, 26, 27.5, 28, 30, 32, 32.5, 34, 35, 36, 38, 40, 42, 44, 45, 46, 48, 50],
];
export const KETTLEBELL_SIZES = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48];

/** Every weight from one to another, for dumbbells that can be set to a weight. */
export function range(from: number, to: number, step: number): number[] {
  const count = Math.floor((to - from) / step + 1e-6) + 1;
  return Array.from({ length: Math.max(0, count) }, (_, index) => Math.round((from + index * step) * 100) / 100);
}

type Setup = Pick<Place, "equipment" | "dumbbells" | "dumbbellPairs" | "kettlebells" | "kettlebellPairs" | "bars" | "plates">;

const NO_WEIGHTS = { dumbbells: [], dumbbellPairs: true, kettlebells: [], kettlebellPairs: false, bars: {}, plates: [] };
/** Most gyms don't have these. */
const NOT_IN_A_GYM: EquipmentId[] = ["sandbag", "weight-vest", "ankle-weights", "low-bar", "chair", "pool", "bike", "push-up-handles", "sliders"];

const counted = (counts: [kg: number, count: number][]) => counts.map(([kg, count]) => ({ kg, count }));

/** Starting points. The user changes what differs. */
export const PRESETS: { id: string; label: string; detail: string; setup: Setup }[] = [
  {
    id: "gym",
    label: "Full gym",
    detail: "Machines, cables, dumbbells up to 50 kg and barbells",
    setup: {
      equipment: ALL_EQUIPMENT.filter((id) => !NOT_IN_A_GYM.includes(id)),
      dumbbells: [...range(1, 10, 1), ...range(12, 50, 2)],
      dumbbellPairs: true,
      kettlebells: range(4, 32, 4),
      kettlebellPairs: true,
      bars: { ...BARS },
      plates: counted([[1.25, 4], [2.5, 4], [5, 4], [10, 4], [15, 4], [20, 8]]),
    },
  },
  {
    id: "home",
    label: "Home weights",
    detail: "Dumbbells from 2 to 20 kg, an adjustable bench and a chair",
    setup: {
      ...NO_WEIGHTS,
      equipment: ["dumbbells", "flat-bench", "incline-bench", "chair"],
      dumbbells: range(2, 20, 2),
    },
  },
  {
    id: "bands",
    label: "Bands",
    detail: "Long and short bands, and a door to fix them to",
    setup: { ...NO_WEIGHTS, equipment: ["long-bands", "mini-bands", "band-anchor", "chair"] },
  },
  { id: "nothing", label: "Nothing", detail: "Only your own weight and a chair", setup: { ...NO_WEIGHTS, equipment: ["chair"] } },
];

/** Every weight that can be put on a bar, the same on both sides, or on a belt without a bar. Sorted. */
export function plateSums(plates: Place["plates"], barKg: number | null): number[] {
  // In hundredths of a kg, so that sums are exact.
  let sums = new Set([0]);
  for (const { kg, count } of plates) {
    const size = Math.round(kg * 100);
    const uses = barKg === null ? count : Math.floor(count / 2);
    const next = new Set<number>();
    for (const sum of sums) for (let used = 0; used <= uses; used++) next.add(sum + used * size);
    sums = next;
  }
  const sides = barKg === null ? 1 : 2;
  return [...sums].map((sum) => (sum * sides) / 100 + (barKg ?? 0)).sort((a, b) => a - b);
}
