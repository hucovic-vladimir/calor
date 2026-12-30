import { describe, expect, it } from "vitest";
import { makeFoods, readTable } from "./kfc.ts";

/** Has the same structure as a line of the real table. Saturated fat, sugar and salt aren't used. */
function line(name: string, amount: number, per100: number[], portion?: number[], kj = Math.round(per100[0]! * 4.184)): string {
  const [kcal, fat, carbs, protein] = per100 as [number, number, number, number];
  const [kcalP, fatP, carbsP, proteinP] = portion ?? per100.map((value) => Math.round(value * amount) / 100);
  const pairs = [[fat, fatP], [1.1, 1.1], [carbs, carbsP], [2.2, 2.2], [protein, proteinP], [0.33, 0.33]];
  const cells = [amount, kj, 999, kcal, Math.round(kcalP!), "31 %", ...pairs.flatMap((pair) => [...pair, "7%"])];
  return ` ${name}      ${cells.map((cell) => String(cell).replace(".", ",")).join("    ")}           •`;
}
const table = (...lines: string[]) => readTable(["Produkt/ Product   Average portion (g)", " 2000   70   20", ...lines, "Uvedené informace jsou"].join("\n"));

const ZINGER = line("Zinger", 170, [262, 13, 21.3, 14.6]);

describe("readTable", () => {
  it("reads the names, the headings and both columns", () => {
    const { rows, report } = table(" Promo", line("Hot Wings 7 ks", 224, [320, 21, 14, 20]), " Nápoje / Drinks", line("Čaj / Tea", 200, [1, 0, 0, 0.1]));
    expect(report).toEqual([]);
    expect(rows).toMatchObject([
      { section: "Promo", name: "Hot Wings 7 ks", english: null, amount: 224 },
      { section: "Nápoje", name: "Čaj", english: "Tea", amount: 200 },
    ]);
    expect(rows[0]!.values).toEqual({
      kcal: { per100: 320, portion: 717 },
      protein: { per100: 20, portion: 44.8 },
      carbs: { per100: 14, portion: 31.36 },
      fat: { per100: 21, portion: 47.04 },
    });
  });

  it("reports names without values", () => {
    const { rows, report } = table(" Promo", " Doritos 100g      •", ZINGER, " Kyblík", " Sendviče / Sandwiches", ZINGER);
    expect(rows).toHaveLength(2);
    expect(report).toEqual([expect.stringContaining("Doritos 100g"), expect.stringContaining("Kyblík")]);
  });

  it("fails if there's no table, instead of guessing", () => {
    expect(() => readTable("KFC")).toThrow("Can't find");
  });
});

describe("makeFoods", () => {
  const foods = (lines: string[], names = {}) => makeFoods(table(" Promo", ...lines).rows, names);

  it("uses the values of the portion, or per 100 g if that's more exact", () => {
    expect(foods([line("Twister / Wrap", 200, [256, 13.2, 25.4, 10.2]), line("BBQ", 25, [102, 0.5, 24, 1.3])], { names: { BBQ: ["BBQ omáčka"] } })).toEqual({
      foods: [
        { id: "bbq-omacka", name: "BBQ omáčka", unit: "g", per: 100, kcal: 102, protein: 1.3, carbs: 24, fat: 0.5, portions: [{ amount: 25 }] },
        { id: "twister", name: "Twister", aliases: ["Wrap"], unit: "g", per: 200, kcal: 512, protein: 20.4, carbs: 50.8, fat: 26.4, portions: [{ amount: 200 }] },
      ],
      report: [],
    });
  });

  it("puts sizes with the same values together", () => {
    const shake = [130, 2.8, 24, 2.8];
    const { foods: made } = foods([
      line("Shake jahodový velký / Milk shake strawberry large", 410, shake),
      line("Shake jahodový malý/ Milk shake strawberry small", 180, shake),
      line("Limonáda / Lemonade 180 ml", 196, [11, 0, 2, 0]),
      line("Limonáda / Lemonade 300 ml", 343, [11, 0, 2.4, 0]),
    ]);
    expect(made).toMatchObject([
      { name: "Limonáda", aliases: ["Lemonade"], per: 343, portions: [{ name: "180 ml", amount: 196 }, { name: "300 ml", amount: 343 }] },
      { name: "Shake jahodový", aliases: ["Milk shake strawberry"], per: 410, portions: [{ name: "Malý", amount: 180 }, { name: "Velký", amount: 410 }] },
    ]);
  });

  it("keeps sizes with other values apart", () => {
    const bubbleTea = [line("Bubble Tea malý /small", 151, [38, 0, 9.2, 0]), line("Bubble Tea velký/large", 454, [43, 0, 10.4, 0])];
    const { foods: made, report } = foods([...bubbleTea, line("Qurrito", 230, [301, 16.4, 22.9, 15]), line("Qurrito grande", 320, [337, 20, 25, 14.5])]);
    expect(made.map(({ name, portions }) => [name, portions])).toEqual([
      ["Bubble Tea malý", [{ amount: 151 }]],
      ["Bubble Tea velký", [{ amount: 454 }]],
      ["Qurrito", [{ amount: 230 }]],
      ["Qurrito grande", [{ amount: 320 }]],
    ]);
    expect(report).toHaveLength(2);
  });

  it("uses the column that fits the calories if they contradict each other", () => {
    const { foods: made, report } = foods([line("Zinger", 170, [262, 13, 21.3, 14.6], [445, 22.1, 36.2, 48])]);
    expect(made).toMatchObject([{ per: 100, protein: 14.6 }]);
    expect(report).toEqual([expect.stringContaining("protein")]);
  });

  it("points out calories that don't fit the kilojoules", () => {
    const { report } = foods([ZINGER, line("Doom Burger", 237, [258, 10.3, 21, 14.1], undefined, 979)]);
    expect(report).toEqual(["Doom Burger: 258 kcal per 100 g, but 979 kJ is 234 kcal"]);
  });

  it("measures drinks in ml, except bubble tea, whose table has the weight", () => {
    const { rows } = table(" Promo", ZINGER, " Nápoje / Drinks", line("Pepsi", 300, [28, 0, 7, 0]), line("Bubble Tea", 151, [38, 0, 9.2, 0]));
    expect(makeFoods(rows).foods.map(({ name, unit }) => [name, unit])).toEqual([["Bubble Tea", "g"], ["Pepsi", "ml"], ["Zinger", "g"]]);
  });
});
