/**
 * Checks every file in data/sources/ and writes what the app loads:
 * public/data/<source>.json, and the list of them in public/data/sources.json.
 *
 *   npm run build:sources
 *
 * Run it after adding or editing a source. Nothing in the app has to change.
 */
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import type { SourceInfo } from "../src/foods/food-file.ts";
import { checkSource, serializeSource, type SourceFile } from "./sources.ts";

const SOURCES_DIR = "data/sources";
const OUTPUT_DIR = "public/data";
const LIST_FILE = `${OUTPUT_DIR}/sources.json`;
/** Has its own format and script, because it has thousands of products. */
const OPEN_FOOD_FACTS_FILE = "foods.json";

const checked = readdirSync(SOURCES_DIR)
  .filter((file) => file.endsWith(".json"))
  .sort()
  .map((file) => {
    const source = JSON.parse(readFileSync(`${SOURCES_DIR}/${file}`, "utf8")) as SourceFile;
    const result = checkSource(source);
    if (source.source !== basename(file, ".json")) result.problems.push(`The file is called ${file}, but "source" is "${source.source}"`);
    console.log(`${file}: ${source.foods.length} foods`);
    for (const warning of result.warnings) console.log(`  Check: ${warning}`);
    for (const problem of result.problems) console.error(`  Problem: ${problem}`);
    return result;
  });

// Checked before writing, so a mistake can't replace a good file.
if (checked.some(({ problems }) => problems.length > 0)) {
  throw new Error("Fix the problems above. Nothing was written.");
}

const list = checked.map(({ shipped: { foods, ...info } }): SourceInfo => ({ ...info, count: foods.length }));
const expected = new Set([OPEN_FOOD_FACTS_FILE, "sources.json", ...list.map(({ source }) => `${source}.json`)]);
for (const file of readdirSync(OUTPUT_DIR)) if (!expected.has(file)) rmSync(`${OUTPUT_DIR}/${file}`);
for (const { shipped } of checked) writeFileSync(`${OUTPUT_DIR}/${shipped.source}.json`, serializeSource(shipped));
writeFileSync(LIST_FILE, `${JSON.stringify(list, null, 2)}\n`);
console.log(`Wrote ${LIST_FILE} and ${list.length} food files`);
