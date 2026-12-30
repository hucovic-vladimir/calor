import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Food, LogEntry } from "../types.ts";
import type { FoodFile, SourceFoods, SourceInfo } from "./food-file.ts";
import { indexFoods, normalize, searchFoods } from "./search.ts";
import { suggestFoods, summarizeUsage } from "./usage.ts";

const per100 = { kcal: 100, protein: 1, carbs: 1, fat: 1 };
const food = (name: string, brand: string | null = null): Food => ({ ref: `off:${name}`, name, brand, per100 });
const none = new Map<string, { lastUsed: string }>();
const names = (foods: Food[]) => foods.map((item) => item.name);

describe("searchFoods", () => {
  const index = indexFoods([
    food("Šunka na rohlík", "Pikok"),
    food("Rohlík tukový", "Tesco"),
    food("Bílý jogurt", "Olma"),
    food("Minirohlíky"),
    food("Kofola Original", "Kofola"),
  ]);

  it("ignores case and diacritics, in the query as well", () => {
    expect(names(searchFoods(index, "ROHLIK tuk", none))).toEqual(["Rohlík tukový"]);
    expect(names(searchFoods(index, "rohlík tuk", none))).toEqual(["Rohlík tukový"]);
  });

  it("matches word beginnings in any order", () => {
    expect(names(searchFoods(index, "jog bil", none))).toEqual(["Bílý jogurt"]);
  });

  it("matches the brand, and needs every word", () => {
    expect(names(searchFoods(index, "olma jogurt", none))).toEqual(["Bílý jogurt"]);
    expect(searchFoods(index, "olma rohlik", none)).toEqual([]);
  });

  it("finds names with an apostrophe however they're typed", () => {
    const burgers = indexFoods([food("Big Mac", "McDonald's"), food("Chips", "Lay’s"), food("Čokoláda", "Côte d'Or")]);
    for (const query of ["mcdonald", "mcdonalds", "mcdonald's", "McDonald’s big"]) {
      expect(names(searchFoods(burgers, query, none)), query).toEqual(["Big Mac"]);
    }
    expect(names(searchFoods(burgers, "lays", none))).toEqual(["Chips"]);
    expect(names(searchFoods(burgers, "cote d or", none))).toEqual(["Čokoláda"]);
  });

  it("finds foods by their other names", () => {
    const burgers = indexFoods([{ ...food("Big Mac", "McDonald's"), aliases: ["bigmac", "mekáč"] }]);
    expect(names(searchFoods(burgers, "mekac bigmac", none))).toEqual(["Big Mac"]);
  });

  it("ranks name starts, then word starts, then matches elsewhere", () => {
    expect(names(searchFoods(index, "rohlik", none))).toEqual(["Rohlík tukový", "Šunka na rohlík", "Minirohlíky"]);
  });

  it("shows products that aren't marked for Czechia after equally good matches", () => {
    const mixed = indexFoods([
      { ...food("Mlieko"), foreign: true },
      { ...food("Mléko"), foreign: true },
      food("Mléko polotučné"),
      food("Čerstvé mléko"),
    ]);
    expect(names(searchFoods(mixed, "mleko", none))).toEqual(["Mléko polotučné", "Mléko", "Čerstvé mléko"]);
  });

  describe("with basic foods", () => {
    const basic = (name: string, ...aliases: string[]): Food => ({ ...food(name), ref: `base:${name}`, basic: true, aliases });
    const mixed = indexFoods([
      basic("Lilek", "eggplant"),
      basic("Vejce syrové", "vajíčka syrová", "egg raw"),
      basic("Vejce smažené", "egg fried"),
      basic("Vaječný bílek", "bílek", "egg white"),
      food("Vejce", "Billa"),
      food("Egg", "Billa"),
      food("Sýr"),
      food("Veggie burger"),
    ]);

    it("shows them before products, in the order of the list", () => {
      expect(names(searchFoods(mixed, "vejce", none))).toEqual(["Vejce syrové", "Vejce smažené", "Vejce"]);
      expect(names(searchFoods(mixed, "vejc", none))).toEqual(["Vejce syrové", "Vejce smažené", "Vejce"]);
      expect(names(searchFoods(mixed, "vajíčka", none))).toEqual(["Vejce syrové"]);
      expect(names(searchFoods(mixed, "raw egg", none))).toEqual(["Vejce syrové"]);
    });

    it("shows them after products if only another word starts the same", () => {
      expect(names(searchFoods(mixed, "egg", none))).toEqual([
        "Vejce syrové",
        "Vejce smažené",
        "Vaječný bílek",
        "Egg",
        "Lilek",
        "Veggie burger",
      ]);
      expect(names(searchFoods(mixed, "sýr", none))).toEqual(["Sýr", "Vejce syrové"]);
    });

    it("puts less common basic foods after the common ones, but before products", () => {
      const rare: Food = { ...food("Vejce křepelčí"), basic: "less common" };
      const sorted = names(searchFoods(indexFoods([rare, food("Vejce v majonéze"), { ...food("Bílek"), basic: true, aliases: ["vejce bílek"] }]), "vejce", none));
      expect(sorted).toEqual(["Bílek", "Vejce křepelčí", "Vejce v majonéze"]);
    });

    it("keeps foods logged before on top, unless the query is only inside a word", () => {
      const used = new Map(["off:Egg", "off:Veggie burger"].map((ref) => [ref, { lastUsed: "2026-12-01" }]));
      expect(names(searchFoods(mixed, "egg", used))).toEqual([
        "Egg",
        "Vejce syrové",
        "Vejce smažené",
        "Vaječný bílek",
        "Veggie burger",
        "Lilek",
      ]);
    });
  });

  it("puts foods logged before first, most recent on top", () => {
    const used = new Map([
      ["off:Minirohlíky", { lastUsed: "2026-12-01" }],
      ["off:Šunka na rohlík", { lastUsed: "2026-12-02" }],
    ]);
    expect(names(searchFoods(index, "rohlik", used))).toEqual(["Šunka na rohlík", "Minirohlíky", "Rohlík tukový"]);
  });

  it("returns nothing for an empty query and respects the limit", () => {
    expect(searchFoods(index, "  ", none)).toEqual([]);
    expect(searchFoods(index, "o", none, 2)).toHaveLength(2);
  });
});

describe("normalize", () => {
  it("handles Czech, Polish and German letters and punctuation", () => {
    expect(normalize("Příliš ŽLUŤOUČKÝ kůň")).toBe("prilis zlutoucky kun");
    expect(normalize("Coca-Cola, Żółty Weiß")).toBe("coca cola zolty weiss");
  });
});

describe("the real food lists", () => {
  const load = <T>(file: string) => JSON.parse(readFileSync(`public/data/${file}.json`, "utf8")) as T;
  const others = load<SourceInfo[]>("sources").flatMap(({ source, basic = false }) =>
    load<SourceFoods>(source).foods.map((item) => ({ ...item, basic })),
  );
  const { rows, czech } = load<FoodFile>("foods");
  const products = rows.map(([id, name, brand], row) => ({ id, name, brand, per100, foreign: row >= czech }));
  const index = indexFoods([...others, ...products].map(({ id, ...item }) => ({ ref: id, ...item })));

  it("finds Rohlík by typing rohlik", () => {
    expect(names(searchFoods(index, "rohlik", none)).some((name) => name.startsWith("Rohlík"))).toBe(true);
  });

  it.each([
    ["Vejce syrové", "vejce", "vejc", "vajíčka", "egg", "eggs"],
    ["Banán", "banan", "banány", "banana"],
    ["Jablko", "jablko", "jablka", "apple"],
    ["Rajče", "rajče", "rajčata", "tomato"],
    ["Kuřecí prsa syrová", "kuřecí", "kuřecí prsa", "chicken", "chicken breast"],
    ["Rýže bílá syrová", "rýže", "rice"],
    ["Ovesné vločky", "vločky", "ovesné vločky", "oats"],
    ["Hovězí zadní syrové", "hovězí", "beef"],
    ["Mléko polotučné 1,5 %", "mléko", "milk"],
    ["Máslo", "máslo", "butter"],
    ["Eidam 30 %", "eidam", "sýr", "cheese"],
    ["Jogurt bílý", "jogurt", "bílý jogurt", "yogurt"],
    ["Tvaroh odtučněný", "tvaroh", "quark"],
    ["Chléb konzumní", "chléb", "chleba", "bread"],
    ["Rohlík tukový", "rohlík", "rohlik"],
    ["Šunka vepřová", "šunka", "ham"],
  ])("offers %s first", (name, ...queries) => {
    for (const query of queries) expect(names(searchFoods(index, query, none))[0], query).toBe(name);
  });

  it("offers products first when they're what was typed", () => {
    for (const [query, start] of [["big mac", "big mac"], ["nutella", "nutella"], ["kofola", "kofola"], ["milka", "milka"]] as const) {
      expect(normalize(searchFoods(index, query, none)[0]!.name), query).toMatch(new RegExp(`^${start}`));
    }
  });

  it("finds every basic food first by its own name", () => {
    for (const { name } of others.filter(({ basic }) => basic)) expect(names(searchFoods(index, name, none))[0], name).toBe(name);
  });
});

describe("usage", () => {
  const entry = (name: string, createdAt: string, amount = 100): LogEntry => ({
    id: createdAt,
    date: "2026-12-24",
    createdAt,
    updatedAt: createdAt,
    foodRef: `off:${name}`,
    name,
    brand: null,
    amount,
    per100,
  });

  it("remembers the last amount and how often a food was logged, in any order", () => {
    const usage = summarizeUsage([entry("A", "3", 30), entry("A", "1", 10), entry("A", "2", 20)]);
    expect(usage.get("off:A")).toMatchObject({ count: 3, lastUsed: "3", lastAmount: 30 });
  });

  it("suggests recent foods, then frequent ones that aren't recent", () => {
    const usage = summarizeUsage([
      entry("Often", "1"),
      entry("Often", "2"),
      entry("Once", "3"),
      entry("New", "4"),
      entry("Newest", "5"),
    ]);
    const { recent, frequent } = suggestFoods(usage, 2);
    expect(names(recent)).toEqual(["Newest", "New"]);
    expect(names(frequent)).toEqual(["Often"]);
  });
});
