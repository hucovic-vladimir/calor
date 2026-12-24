/** Progress towards a goal. Decorative: the text beside it says the same thing. */
export function Meter({ value, goal }: { value: number; goal: number }) {
  return (
    <span className="meter" aria-hidden="true">
      <span style={{ width: `${Math.min(100, (value / goal) * 100)}%` }} />
    </span>
  );
}
