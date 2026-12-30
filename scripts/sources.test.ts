import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkSource, serializeSource, type SourceFile, type SourceFood } from "./sources.ts";

const burger: SourceFood = {
  id: "burger",
  name: "Burger",
  unit: "g",
  per: 200,
  kcal: 500,
  protein: 25,
  carbs: 40,
  fat: 26.6,
  portions: [{ amount: 200 }],
};
const source = (foods: SourceFood[], change: Partial<SourceFile> = {}): SourceFile => ({
  source: "bistro",
  name: "Bistro",
  url: "https://example.com/menu",
  retrieved: "2026-12-30",
  foods,
  ...change,
});
const problemsOf = (change: Partial<SourceFood>) => checkSource(source([{ ...burger, ...change }])).problems;

describe("checkSource", () => {
  it("turns values per portion into values per 100", () => {
    const { shipped, problems, warnings } = checkSource(source([burger], { brand: "Bistro", aliases: ["bistráč"] }));
    expect(problems).toEqual([]);
    expect(warnings).toEqual([]);
    expect(shipped.foods).toEqual([
      {
        id: "burger",
        name: "Burger",
        brand: "Bistro",
        per100: { kcal: 250, protein: 12.5, carbs: 20, fat: 13.3 },
        unit: "g",
        portions: [{ kind: "serving", amount: 200 }],
        aliases: ["bistráč"],
      },
    ]);
  });

  it("keeps the kind and the names of portions", () => {
    const portions: SourceFood["portions"] = [{ kind: "piece", amount: 123 }, { kind: "piece", name: "Cherry", amount: 17 }, { name: "Porce", amount: 80 }];
    expect(checkSource(source([{ ...burger, portions }])).shipped.foods[0]!.portions).toEqual([
      { kind: "piece", amount: 123 },
      { kind: "piece", name: "Cherry", amount: 17 },
      { kind: "serving", name: "Porce", amount: 80 },
    ]);
  });

  it("keeps unknown values unknown", () => {
    expect(checkSource(source([{ ...burger, fat: null }])).shipped.foods[0]!.per100.fat).toBeNull();
  });

  it.each<[string, Partial<SourceFood>, string]>([
    ["a missing value", { protein: undefined as never }, "protein is undefined"],
    ["text instead of a number", { fat: "26,6" as never }, "fat is 26,6"],
    ["unknown calories", { kcal: null as never }, "kcal is null"],
    ["kilojoules instead of calories", { kcal: 2092 }, "impossible"],
    ["more than 100 g of macros", { carbs: 160 }, "macros add up"],
    ["values for nothing", { per: 0 }, '"per" is 0'],
    ["an unknown unit", { unit: "oz" as never }, "unit"],
    ["an id that can't be an address", { id: "Můj burger" }, "ids can only"],
    ["sizes without names", { portions: [{ amount: 100 }, { amount: 200 }] }, "needs a name"],
    ["an unknown kind of portion", { portions: [{ kind: "slice" as "piece", amount: 20 }] }, "isn't a kind of portion"],
    ["a size used twice", { portions: [{ name: "Malé", amount: 100 }, { name: "Malé", amount: 200 }] }, "Malé"],
    ["a portion of nothing", { portions: [{ amount: 0 }] }, "a portion of 0"],
  ])("refuses %s", (_, change, message) => {
    expect(problemsOf(change).join("\n")).toContain(message);
  });

  it("refuses repeated foods and ids that are taken", () => {
    expect(checkSource(source([burger, burger])).problems).toHaveLength(2);
    expect(checkSource(source([burger], { source: "off" })).problems).toHaveLength(1);
    expect(checkSource(source([burger], { retrieved: "30. 12. 2026" })).problems).toHaveLength(1);
  });

  it("points out calories that don't fit the macros", () => {
    const { problems, warnings } = checkSource(source([{ ...burger, fat: 5 }]));
    expect(problems).toEqual([]);
    expect(warnings).toHaveLength(1);
  });
});

describe("the sources in data/sources", () => {
  const read = (path: string) => readFileSync(path, "utf8");
  const files = readdirSync("data/sources");
  const list = JSON.parse(read("public/data/sources.json")) as { source: string }[];

  it("are all in the app's list", () => {
    expect(list.map((item) => `${item.source}.json`)).toEqual(files.sort());
  });

  it.each(files)("%s is right, and the app has its latest version", (file) => {
    const { shipped, problems } = checkSource(JSON.parse(read(`data/sources/${file}`)) as SourceFile);
    expect(problems).toEqual([]);
    expect(serializeSource(shipped), "Run npm run build:sources").toBe(read(`public/data/${file}`));
  });
});
