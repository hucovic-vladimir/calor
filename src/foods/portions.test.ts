import { describe, expect, it } from "vitest";
import { measureToColumns, rowToMeasure, type FoodRow } from "./food-file.ts";
import { readPortions } from "./portions.ts";

/** For example "ml package 1500, piece 250". */
function read(quantity: string | null, serving: string | null = null, categories: string | null = null): string {
  const { unit, portions = [] } = readPortions({ quantity, serving, categories });
  return [unit, portions.map(({ kind, amount }) => `${kind} ${amount}`).join(", ")].filter(Boolean).join(" ");
}

describe("readPortions", () => {
  it("reads the package size in g or ml", () => {
    expect(read("150 g")).toBe("g package 150");
    expect(read("500ml ℮")).toBe("ml package 500");
    expect(read("1,5 l")).toBe("ml package 1500");
    expect(read("0.7 kg")).toBe("g package 700");
    expect(read("25 cl")).toBe("ml package 250");
  });
  it("reads one piece of a multipack", () => {
    expect(read("4 x 125 g")).toBe("g package 500, piece 125");
    expect(read("500g ( 4x125g )")).toBe("g package 500, piece 125");
    expect(read("43.75 g (25 x 1.75 g)")).toBe("g package 43.8, piece 1.8");
    // A crate is too much for one entry, but a bottle isn't.
    expect(read("20 × 0,5 l")).toBe("ml piece 500");
    expect(read("1 x 80 g")).toBe("g package 80");
  });
  it("offers a serving only if it says something new", () => {
    expect(read("400 g", "1 portion (30 g)")).toBe("g package 400, serving 30");
    expect(read(null, "14,2g")).toBe("g serving 14.2");
    expect(read("150 g", "150.0g")).toBe("g package 150");
    expect(read("400 g", "100 g")).toBe("g package 400");
    expect(read("150 g", "200 g")).toBe("g package 150");
    expect(read("50 g", "250 ml")).toBe("g package 50");
  });
  it("uses the weight of ice cream, never its volume", () => {
    const iceCream = "en:desserts,en:frozen-desserts,en:ice-creams-and-sorbets";
    expect(read("900 ml", null, iceCream)).toBe("");
    expect(read("480 g (900 ml)", null, iceCream)).toBe("g package 480");
    expect(read("500 ml, 400 g")).toBe("g package 400");
  });
  it("ignores what it can't read", () => {
    for (const text of [null, "", "10 ks", "250", "13 oz", "0 g", "1g", "75 bags"]) {
      expect(readPortions({ quantity: text, serving: text, categories: null }).portions ?? [], String(text)).not.toContainEqual(
        expect.objectContaining({ kind: "package" }),
      );
    }
  });
  it("survives being written to a food list and read back", () => {
    for (const quantity of ["4 x 125 g", "1 l", "10 ks", "20 x 0,5 l"]) {
      for (const serving of ["30 g", "200 ml", "100 g", null]) {
        const measure = readPortions({ quantity, serving, categories: null });
        const row: FoodRow = ["1", "a", null, 1, null, null, null, 7, ...measureToColumns(measure)];
        expect(rowToMeasure(JSON.parse(JSON.stringify(row)) as FoodRow)).toEqual(measure);
      }
    }
  });
});
