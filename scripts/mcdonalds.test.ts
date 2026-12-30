import { describe, expect, it } from "vitest";
import { readMenu, readPage } from "./mcdonalds.ts";

type Row = [title: string, portion: string, per100: string];
const FRIES = { small: ["960 kJ", "229 kcal", "11 g", "29 g", "3 g"], large: ["1800 kJ", "430 kcal", "20 g", "54 g", "5.4 g"] };
const FRIES_100 = ["1200 kJ", "286 kcal", "14 g", "36 g", "4 g"];

const rows = (portion: string[], per100: string[]): Row[] =>
  ["Energie", "Energie", "Tuky", "Sacharidy", "B&iacute;lkoviny"].map((title, index) => [title, portion[index]!, per100[index]!]);

/** Has the same structure as a page of the real site. */
function page(slug: string, name: string, tables: Row[][], labels: string[] = []) {
  const select = `<select class="variantSelect">${labels.map((label) => `<option value="x">\n ${label}\n</option>`).join("")}</select>`;
  const body = tables.map(
    (table) => `<table class="table"><thead><tr><th>${labels.length > 0 ? select : ""}</th><th>Na porci</th></tr></thead><tbody>
      ${table.map((cells) => `<tr>${cells.map((cell) => `<td><b>${cell}</b></td>`).join("")}<td>5</td></tr>`).join('<tr><td colspan="4"></td></tr>')}
    </tbody></table>`,
  );
  return readPage(slug, `<h1 class="title">${name}</h1>${body.join("")}`.replaceAll("&iacute;", "í"));
}

describe("readMenu", () => {
  it("works out the weight of a portion from the two columns", () => {
    const bigMac = page("hovezi/big-mac", "Big Mac®", [
      rows(["2135 kJ", "510 kcal", "27.1 g", "40.4 g", "24.7 g"], ["993 kJ", "237 kcal", "12.6 g", "19 g", "11.5 g"]),
    ]);
    expect(readMenu([bigMac], { "big-mac": ["bigmac"] })).toEqual({
      foods: [
        {
          id: "big-mac",
          name: "Big Mac",
          aliases: ["bigmac"],
          unit: "g",
          per: 215,
          kcal: 510,
          protein: 24.7,
          carbs: 40.4,
          fat: 27.1,
          portions: [{ amount: 215 }],
        },
      ],
      report: [],
    });
  });

  it("makes one food with several sizes, with the values of the largest", () => {
    const fries = page("prilohy/hranolky", "Hranolky", [rows(FRIES.large, FRIES_100), rows(FRIES.small, FRIES_100)], ["Velké", "Malé"]);
    const [food, ...others] = readMenu([fries]).foods;
    expect(others).toEqual([]);
    expect(food).toMatchObject({ per: 150, kcal: 430, portions: [{ name: "Malé", amount: 80 }, { name: "Velké", amount: 150 }] });
  });

  it("uses the volume of a drink, but not of a milk shake, which has air in it", () => {
    const cola = page(
      "napoje/cola",
      "Cola",
      [
        rows(["685 kJ", "164 kcal", "0 g", "41 g", "0 g"], ["174 kJ", "42 kcal", "0 g", "10 g", "0 g"]),
        rows(["869 kJ", "208 kcal", "0 g", "52 g", "0 g"], ["174 kJ", "41 kcal", "0 g", "10 g", "0 g"]),
      ],
      ["0.4 l", "0.5 l"],
    );
    const shake = page(
      "dezerty/shake",
      "Shake",
      [
        rows(["858 kJ", "204 kcal", "4 g", "36 g", "5.8 g"], ["496 kJ", "118 kcal", "2.3 g", "21 g", "3.3 g"]),
        rows(["1369 kJ", "326 kcal", "6.4 g", "57 g", "9.2 g"], ["496 kJ", "118 kcal", "2.3 g", "21 g", "3.3 g"]),
      ],
      ["0.25 l", "0.4 l"],
    );
    const [first, second] = readMenu([cola, shake]).foods;
    expect(first).toMatchObject({ unit: "ml", per: 500, portions: [{ name: "0,4 l", amount: 400 }, { name: "0,5 l", amount: 500 }] });
    expect(second).toMatchObject({ unit: "g", per: 276, portions: [{ name: "0,25 l", amount: 173 }, { name: "0,4 l", amount: 276 }] });
  });

  it("makes separate foods of buns and toppings", () => {
    const a = rows(FRIES.small, FRIES_100);
    const b = rows(FRIES.large, FRIES_100);
    const foods = (labels: string[], tables: Row[][]) => readMenu([page("x/y", "McX", tables, labels)]).foods.map((food) => food.name);
    expect(foods(["Bezlepková žemle", "Klasická žemle"], [a, b])).toEqual(["McX", "McX, bezlepková žemle"]);
    expect(foods(["McX", "Karamelová poleva"], [a, b])).toEqual(["Karamelová poleva", "McX"]);
    // The page then simply hasn't been filled in.
    expect(foods(["Klasická žemle", "Bezlepková žemle"], [a, a])).toEqual(["McX"]);
  });

  it("uses the column that fits the calories if they contradict each other", () => {
    const croissant = page("snidane/croissant", "Croissant", [
      rows(["1307 kJ", "313 kcal", "17 g", "34 g", "10 g"], ["1742 kJ", "417 kcal", "23 g", "45 g", "5.1 g"]),
    ]);
    const { foods, report } = readMenu([croissant]);
    expect(foods[0]).toMatchObject({ per: 100, protein: 5.1, portions: [{ amount: 75 }] });
    expect(report).toEqual([expect.stringContaining("protein")]);
  });

  it("leaves out what it can't use, and says so", () => {
    const zeros = ["0 kJ", "0 kcal", "0 g", "0 g", "0 g"];
    const { foods, report } = readMenu([page("napoje/caj", "Čaj", [rows(zeros, zeros)]), page("menu/box", "Box", [])]);
    expect(foods).toEqual([]);
    expect(report).toHaveLength(2);
  });
});

describe("readPage", () => {
  it("fails if the page has changed, instead of guessing", () => {
    expect(() => readPage("a/b", "<h2>Big Mac</h2>")).toThrow("no name");
    expect(() => page("a/b", "X", [rows(FRIES.small, FRIES_100).slice(0, 4)])).toThrow("no protein");
    expect(() => page("a/b", "X", [rows(["asi 960 kJ", ...FRIES.small.slice(1)], FRIES_100)])).toThrow("can't read");
    expect(() => page("a/b", "X", [rows(FRIES.small, FRIES_100), rows(FRIES.large, FRIES_100)])).toThrow("labels");
  });
});
