import { useEffect, useRef, useState } from "react";
import type { BackupData } from "../backup.ts";
import { BackupSection } from "../components/BackupSection.tsx";
import { ExternalLink } from "../components/ExternalLink.tsx";
import { FoodTableSection } from "../components/FoodTableSection.tsx";
import { NumberField } from "../components/Field.tsx";
import { Icon } from "../components/Icon.tsx";
import { ReminderSection } from "../components/ReminderSection.tsx";
import { TabBar } from "../components/TabBar.tsx";
import { formatFullDate } from "../dates.ts";
import type { Catalog } from "../foods/catalog.ts";
import type { FoodTable } from "../foods/nutridatabaze.ts";
import { describePlan } from "../goals/plan.ts";
import { parseAmount } from "../numbers.ts";
import { useOffline } from "../offline.ts";
import { openScreen, path } from "../router.ts";
import { saveGoal, type HabitRecords } from "../storage/index.ts";
import type { GoalPlan, Goals, UserFood } from "../types.ts";

const OFFLINE_TEXT = {
  ready: "Ready. Searching and logging work without a connection.",
  preparing: "Not ready yet. Keep the app open for a moment while you're online.",
  unsupported: "This browser can't store the app for offline use.",
};

type Props = {
  goals: Goals | undefined;
  goalPlan: GoalPlan | null | undefined;
  userFoods: UserFood[] | undefined;
  habitRecords: HabitRecords | undefined;
  catalog: Catalog;
  foodTable: FoodTable | null | undefined;
  onImported: (message: string, previous: BackupData) => void;
  onFoodTableChanged: (message: string, previous: FoodTable | null) => void;
};

export function Settings({ goals, goalPlan, userFoods, habitRecords, catalog, foodTable, onImported, onFoodTableChanged }: Props) {
  const { shipped } = catalog;
  const { status } = useOffline();
  return (
    <>
      <header className="screen-header">
        <h1>Settings</h1>
      </header>
      <main className="settings">
        <section aria-labelledby="goals-heading">
          <h2 id="goals-heading">Daily goals</h2>
          <div className="food-list">
            <button type="button" className="food-row" onClick={() => openScreen(path("/goal-plan"))}>
              <span className="food-text">
                <span>Calculate from your weight</span>
                {goalPlan && <span className="muted">{describePlan(goalPlan)}</span>}
              </span>
              <span className="row-end">
                <Icon name="forward" />
              </span>
            </button>
          </div>
          <p className="muted">Or type them. Changes save as you type. Leave a goal empty if you don't want one.</p>
          {goals && (
            <div className="field-grid">
              <GoalField label="Energy in kcal" goalKey="kcal" goals={goals} />
              <GoalField label="Protein in g" goalKey="protein" goals={goals} />
              <GoalField label="Carbs in g" goalKey="carbs" goals={goals} />
              <GoalField label="Fat in g" goalKey="fat" goals={goals} />
            </div>
          )}
        </section>

        <section aria-labelledby="my-foods-heading">
          <h2 id="my-foods-heading">Your foods</h2>
          <div className="food-list">
            <button type="button" className="food-row" onClick={() => openScreen(path("/my-foods"))}>
              <span>Foods you added</span>
              <span className="row-end">
                {userFoods?.length ?? ""}
                <Icon name="forward" />
              </span>
            </button>
          </div>
        </section>

        <ReminderSection records={habitRecords} />

        <BackupSection onImported={onImported} />

        <section aria-labelledby="offline-heading">
          <h2 id="offline-heading">Offline use</h2>
          <p data-testid="offline-status">{OFFLINE_TEXT[status]}</p>
        </section>

        <section aria-labelledby="food-list-heading">
          <h2 id="food-list-heading">Food list</h2>
          {shipped && (
            <p data-testid="food-list-version">
              Version {shipped.version}, with {shipped.productCount.toLocaleString("en-GB")} products.
            </p>
          )}
          <p className="muted">
            Products come from <ExternalLink href="https://world.openfoodfacts.org">Open Food Facts</ExternalLink>. The
            product list, and the typical values worked out from it, are available under the{" "}
            <ExternalLink href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License (ODbL)</ExternalLink>
            . Product photos are by Open Food Facts contributors, under{" "}
            <ExternalLink href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</ExternalLink>, resized.
          </p>
          {shipped && shipped.sources.length > 0 && (
            <>
              <p className="muted">Other foods come from:</p>
              <ul className="contents muted">
                {shipped.sources.map(({ source, name, url, count, retrieved }) => (
                  <li key={source}>
                    <ExternalLink href={url}>{name}</ExternalLink>, {count.toLocaleString("en-GB")} foods, as of {formatFullDate(retrieved)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <FoodTableSection table={foodTable} catalog={catalog} onChanged={onFoodTableChanged} />
      </main>
      <TabBar current="settings" />
    </>
  );
}

function GoalField({ label, goalKey, goals }: { label: string; goalKey: keyof Goals; goals: Goals }) {
  const saved = String(goals[goalKey] ?? "");
  const [text, setText] = useState(saved);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  // Shows a goal changed by an import, but never overwrites what's being typed.
  useEffect(() => {
    if (document.activeElement === input.current) return;
    setText(saved);
    setError(null);
  }, [saved]);

  async function change(value: string) {
    setText(value);
    const goal = parseAmount(value);
    if (goal === null && value.trim() !== "") {
      setError("Enter a number above 0, or leave empty.");
      return;
    }
    try {
      await saveGoal(goalKey, goal);
      setError(null);
    } catch {
      setError("This couldn't be saved on your device. Try again.");
    }
  }

  return <NumberField ref={input} label={label} value={text} error={error} onValueChange={change} />;
}
