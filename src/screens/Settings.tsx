import { useState } from "react";
import { NumberField } from "../components/Field.tsx";
import { Icon } from "../components/Icon.tsx";
import { TabBar } from "../components/TabBar.tsx";
import type { Catalog } from "../foods/catalog.ts";
import { parseAmount } from "../numbers.ts";
import { openScreen, path } from "../router.ts";
import { saveGoal } from "../storage/index.ts";
import type { Goals, UserFood } from "../types.ts";

type Props = { goals: Goals | undefined; userFoods: UserFood[] | undefined; catalog: Catalog };

export function Settings({ goals, userFoods, catalog }: Props) {
  const { shipped } = catalog;
  return (
    <>
      <header className="screen-header">
        <h1>Settings</h1>
      </header>
      <main className="settings">
        <section aria-labelledby="goals-heading">
          <h2 id="goals-heading">Daily goals</h2>
          <p className="muted">Changes save as you type. Leave a goal empty if you don't want one.</p>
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

        <section aria-labelledby="food-list-heading">
          <h2 id="food-list-heading">Food list</h2>
          {shipped && (
            <p data-testid="food-list-version">
              Version {shipped.version}, with {shipped.productCount.toLocaleString("en-GB")} products and{" "}
              {shipped.stapleCount.toLocaleString("en-GB")} everyday foods.
            </p>
          )}
          <p className="muted">
            Products come from <ExternalLink href="https://world.openfoodfacts.org">Open Food Facts</ExternalLink>. The
            product list is available under the{" "}
            <ExternalLink href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License (ODbL)</ExternalLink>
            . Everyday foods come from{" "}
            <ExternalLink href="https://fdc.nal.usda.gov">USDA FoodData Central</ExternalLink>.
          </p>
        </section>
      </main>
      <TabBar current="settings" />
    </>
  );
}

function GoalField({ label, goalKey, goals }: { label: string; goalKey: keyof Goals; goals: Goals }) {
  const [text, setText] = useState(() => String(goals[goalKey] ?? ""));
  const [error, setError] = useState<string | null>(null);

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

  return <NumberField label={label} value={text} error={error} onValueChange={change} />;
}

function ExternalLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}
