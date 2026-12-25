import { useEffect, useRef, useState, type FormEvent } from "react";
import { CameraView } from "../components/CameraView.tsx";
import { Field } from "../components/Field.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { parseBarcode } from "../foods/barcode.ts";
import { userFoodRef, type Catalog } from "../foods/catalog.ts";
import { lookUpProduct, type LookupResult } from "../foods/lookup.ts";
import { path, replaceScreen } from "../router.ts";
import type { FoodRef, UserFood } from "../types.ts";

/** What an online lookup of a barcode returned. */
export type ScannedProduct = { code: string; result: LookupResult };

type Props = {
  /** null means today. */
  day: string | null;
  dayLabel: string | null;
  catalog: Catalog;
  userFoods: UserFood[] | undefined;
  onLookedUp: (product: ScannedProduct) => void;
};

/** Finds a food by barcode: first the user's own, then the shipped list, then online. */
export function Scan({ day, dayLabel, catalog, userFoods, onLookedUp }: Props) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState<string | null>(null);
  const onScreen = useRef(false);
  useEffect(() => {
    onScreen.current = true;
    return () => {
      onScreen.current = false;
    };
  }, []);

  function findOnDevice(code: string): FoodRef | null {
    const own = userFoods?.find((food) => food.code === code);
    if (own) return userFoodRef(own.id);
    const shipped = `off:${code}`;
    return catalog.foods.has(shipped) ? shipped : null;
  }

  async function find(code: string) {
    const food = findOnDevice(code);
    if (food) {
      replaceScreen(path("/add", { day, food }));
      return;
    }
    setLookingUp(code);
    const result = await lookUpProduct(code);
    if (!onScreen.current) return;
    onLookedUp({ code, result });
    replaceScreen(path("/food", { day, code }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const code = parseBarcode(typed);
    if (code) void find(code);
    else setError("This isn't a valid barcode. Check all 8, 12 or 13 digits.");
  }

  return (
    <>
      <ScreenHeader title="Scan barcode" detail={dayLabel} back={path("/add", { day })} />
      <main>
        {catalog.status === "loading" ? (
          <p className="empty">Loading the food list…</p>
        ) : lookingUp ? (
          <p className="empty" role="status">
            Looking up {lookingUp} on Open Food Facts…
          </p>
        ) : (
          <div className="form">
            <CameraView onCode={(code) => void find(code)} />
            <form className="form" onSubmit={submit} noValidate>
              <Field
                label="Or type the barcode"
                inputMode="numeric"
                enterKeyHint="search"
                value={typed}
                error={error}
                onValueChange={(value) => {
                  setTyped(value);
                  setError(null);
                }}
              />
              <button type="submit" className="secondary">
                Find food
              </button>
            </form>
          </div>
        )}
      </main>
    </>
  );
}
