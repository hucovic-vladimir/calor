import { openScreen, openTab, path } from "../router.ts";
import { Icon } from "./Icon.tsx";

type Tab = "today" | "history" | "settings";
const TABS = [
  { tab: "today", label: "Today", screen: "/" },
  { tab: "history", label: "History", screen: "/history" },
  { tab: "settings", label: "Settings", screen: "/settings" },
] as const;

/** `current` is null on a past or future day, where the Today tab leads back to today. */
export function TabBar({ current, day = null }: { current: Tab | null; day?: string | null }) {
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
      <button
        type="button"
        className="primary"
        aria-label="Add food"
        onClick={() => {
          // From History and Settings, land on Today after saving, where the new entry shows.
          if (current === "history" || current === "settings") openTab(path("/"));
          openScreen(path("/add", { day }));
        }}
      >
        <Icon name="plus" />
        Add
      </button>
    </div>
  );
}
