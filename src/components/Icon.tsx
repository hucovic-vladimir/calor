const PATHS = {
  back: "M15 5l-7 7 7 7",
  forward: "M9 5l7 7-7 7",
  plus: "M12 5v14M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7.5",
  habits: "M8.5 12.5l2.5 2.5 4.5-5M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  workouts: "M7 7v10M4 9.5v5M17 7v10M20 9.5v5M7 12h10",
  history: "M5 20v-7M12 20V4M19 20v-11",
  food: "M4 11h16a8 8 0 0 1-16 0zM9 20h6M9 4.5v3M14 4.5v3",
  settings: "M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5",
};

/** Decorative: the button around it carries the label. */
export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
