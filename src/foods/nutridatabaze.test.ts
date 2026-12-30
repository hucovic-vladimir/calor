import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Food, FoodRef } from "../types.ts";
import type { SourceFoods, SourceInfo } from "./food-file.ts";
import { FoodTableError, isReplaced, parseFoodTable, withFoodTable, type FoodTable } from "./nutridatabaze.ts";
import { indexFoods, searchFoods } from "./search.ts";

// All values here are made up, because the real ones may not be passed on.
const HEADER = "OrigFdCd; OrigFdNm; EngFdNam; ENERC [kJ]; ENERC [kcal]; FAT [g]; CHOT [g]; CHO [g]; PROT [g]";
const ROWS = [
  "0078; Vejce slepičí; Egg, hen; 1; 111; 11; 9; 1.5; 22",
  "0113; Mléko\u00a0polotučné; Milk, semi-skimmed; 1; 100; 10; 9; 5; -",
  "0196; Rohlík bílý; Roll; 1; 1; 1; 1; 1; 1",
  "9001; Maso kuřecí,  křídla,; Chicken, wings; 1; 200; 12,5; 0; 0; 20",
  "9002; Maso vepřové, výrobní, V1; Pork; 1; 1; 1; 1; 1; 1",
  "9003; pistáciové máslo; ; 1; 600; 50; 9; -; 20",
];
const NOW = new Date("2026-12-30T12:00:00Z");

/** Windows-1250, like the real file. Browsers can only decode it. */
function encode(text: string): ArrayBuffer {
  const letters = new TextDecoder("windows-1250").decode(Uint8Array.from({ length: 256 }, (_, byte) => byte));
  return Uint8Array.from(text, (letter) => letters.indexOf(letter)).buffer;
}
const parse = (lines: string[], name = "NutriDatabaze-v11.26-data-export.csv") =>
  parseFoodTable(encode([HEADER, ...lines, ""].join("\r\n")), name, NOW);

describe("parseFoodTable", () => {
  it("reads names, calories and macros", () => {
    const table = parse(ROWS);
    expect(table).toMatchObject({ version: "11.26", addedAt: NOW.toISOString() });
    expect(table.foods).toHaveLength(ROWS.length);
    expect(table.foods[0]).toEqual({
      code: "0078",
      name: "Vejce slepičí",
      english: "Egg, hen",
      per100: { kcal: 111, protein: 22, carbs: 1.5, fat: 11 },
    });
  });

  it("cleans names, reads decimal commas, and keeps unknown values unknown", () => {
    const [, milk, , wings, , pistachio] = parse(ROWS).foods;
    expect(milk).toMatchObject({ name: "Mléko polotučné", per100: { protein: null } });
    expect(wings).toMatchObject({ name: "Maso kuřecí, křídla", per100: { carbs: 0, fat: 12.5 } });
    expect(pistachio).toMatchObject({ name: "Pistáciové máslo", per100: { carbs: null } });
  });

  it("reads a file that was saved again as UTF-8, with any name", () => {
    const bytes = new TextEncoder().encode(`\ufeff${HEADER}\n${ROWS[0]}`).buffer as ArrayBuffer;
    expect(parseFoodTable(bytes, "potraviny.csv", NOW)).toMatchObject({ version: null, foods: [{ name: "Vejce slepičí" }] });
  });

  it("refuses other files and damaged ones", () => {
    expect(() => parseFoodTable(encode("datum;hodnota\r\n1;2"), "a.csv", NOW)).toThrow(FoodTableError);
    expect(() => parse([])).toThrow("damaged");
    expect(() => parse([...ROWS, "9004; Useknutý řá"])).toThrow("damaged");
  });
});

const food = (ref: FoodRef, name: string, unit: Food["unit"] = "g"): Food => ({
  ref,
  name,
  brand: null,
  per100: { kcal: 1, protein: 1, carbs: 1, fat: 1 },
  unit,
  basic: true,
  aliases: ["alias"],
  portions: [{ kind: "piece", amount: 50 }],
});

describe("withFoodTable", () => {
  const own = [food("base:vejce-syrove", "Vejce syrové"), food("typical-cz:mleko-polotucne", "Mléko", "ml"), food("base:kava-cerna", "Káva")];
  const foods = withFoodTable(own, parse(ROWS));

  it("changes only the values of foods it has too", () => {
    expect(foods[0]).toEqual({
      ...own[0],
      per100: { kcal: 111, protein: 22, carbs: 1.5, fat: 11 },
      origin: "NutriDatabaze.cz: Vejce slepičí",
    });
    expect(foods[2]).toBe(own[2]);
    expect(foods.filter(isReplaced)).toHaveLength(2);
  });

  it("turns values per 100 g into values per 100 ml", () => {
    expect(foods[1]!.per100).toEqual({ kcal: 103, protein: null, carbs: 5.2, fat: 10.3 });
  });

  it("adds the rest as basic foods, but not twice, and not what nobody eats", () => {
    expect(foods.slice(3).map(({ ref }) => ref)).toEqual(["nutridatabaze:9001", "nutridatabaze:9003"]);
    expect(foods[3]).toMatchObject({ basic: "less common", unit: "g", aliases: ["Chicken, wings", "kuřecí, křídla"] });
  });
});

const RAW = "data/raw/nutridatabaze";
const file = existsSync(RAW) ? readdirSync(RAW).find((name) => name.endsWith(".csv")) : undefined;

/** Only where the real file is, so never on GitHub. */
describe.runIf(file)("the real file", () => {
  const load = <T>(name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, "utf8")) as T;
  const own = load<SourceInfo[]>("sources").flatMap(({ source, basic = false }) =>
    load<SourceFoods>(source).foods.map(({ id, ...item }): Food => ({ ref: `${source}:${id}`, basic, ...item })),
  );
  const table = (): FoodTable => {
    const bytes = readFileSync(`${RAW}/${file}`);
    return parseFoodTable(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer, file!, NOW);
  };

  it("has every code, with all values", () => {
    const source = readFileSync("src/foods/nutridatabaze.ts", "utf8");
    const pairs = [...source.matchAll(/^ {2}"([a-z-]+:[a-z0-9-]+)": "(\d{4})",$/gm)].map(([, ref, code]) => ({ ref, code }));
    const replaced = withFoodTable(own, table()).filter(isReplaced);
    expect(replaced.map(({ ref }) => ref).sort()).toEqual(pairs.map(({ ref }) => ref).sort());
    expect(new Set(pairs.map(({ code }) => code)).size).toBe(pairs.length);
    for (const { name, per100 } of replaced) expect(Object.values(per100), name).not.toContain(null);
  });

  it("still finds the app's own basic foods first by their names", () => {
    const foods = withFoodTable(own, table());
    const index = indexFoods(foods);
    for (const { name } of own.filter(({ basic }) => basic)) expect(searchFoods(index, name, new Map())[0]!.name, name).toBe(name);
  });
});
