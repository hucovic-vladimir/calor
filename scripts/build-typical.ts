/**
 * Builds data/sources/typical-cz.json: plain foods such as milk, cheese and
 * bread, with the median values of the Czech products in public/data/foods.json.
 *
 *   npm run build:typical
 *
 * The foods are in typical-foods.ts. `npm run build:foods` runs this too.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { FoodFile } from "../src/foods/food-file.ts";
import { serializeSource } from "./sources.ts";
import { TYPICAL_FOODS } from "./typical-foods.ts";
import { makeTypical } from "./typical.ts";

const FOODS_FILE = "public/data/foods.json";
const OUTPUT_FILE = "data/sources/typical-cz.json";
const MIN_FOODS = 40;

const { version, rows, czech } = JSON.parse(readFileSync(FOODS_FILE, "utf8")) as FoodFile;
const { foods, report } = makeTypical(TYPICAL_FOODS, rows, czech);
for (const line of report) console.log(`  ${line}`);
if (foods.length < MIN_FOODS) throw new Error(`Only ${foods.length} foods made. ${OUTPUT_FILE} was not changed.`);

const output = serializeSource({
  source: "typical-cz",
  name: "Open Food Facts (typical values of Czech products)",
  url: "https://world.openfoodfacts.org",
  retrieved: version,
  basic: true,
  foods,
});
writeFileSync(OUTPUT_FILE, output);
console.log(`Wrote ${OUTPUT_FILE}: ${foods.length} foods`);
