import { openScreen, openTab, path } from "../router.ts";
import { Icon } from "./Icon.tsx";

type Tab = "food" | "habits" | "history" | "settings";
const TABS = [
  { tab: "food", label: "Food", screen: "/" },
  { tab: "habits", label: "Habits", screen: "/habits" },
  { tab: "history", label: "History", screen: "/history" },
  { tab: "settings", label: "Settings", screen: "/settings" },
] as const;

type Props = {
  /** null on a past or future day, where the tab leads back to today. */
  current: Tab | null;
  /** What the Add button adds. */
  adds?: "food" | "habit";
  /** The day to add food to. null means today. */
  day?: string | null;
};

export function TabBar({ current, adds = "food", day = null }: Props) {
  function add() {
    if (adds === "habit") return openScreen(path("/habit-form"));
    // From History and Settings, land on Food after saving, where the new entry shows.
    if (current === "history" || current === "settings") openTab(path("/"));
    openScreen(path("/add", { day }));
  }

  return (
    <div className="tab-bar">
      <nav aria-label="Main">
        {TABS.map(({ tab, label, screen }) => (
          <button
            key={tab}
            type="button"
            aria-current={tab === current ? "page" : undefined}
            onClick={() => tab !== current && openTab(path(screen))}
          >
            <Icon name={tab} />
            {label}
          </button>
        ))}
      </nav>
      <button type="button" className="primary" aria-label={adds === "habit" ? "Add habit" : "Add food"} onClick={add}>
        <Icon name="plus" />
        <span className="add-label">Add</span>
      </button>
    </div>
  );
}
