/**
 * Builds data/sources/kfc-cz.json from KFC's table of nutrition values, a PDF
 * with one page that's linked on kfc.cz/podminky.
 *
 *   npm run build:kfc              reuse the downloaded table if there is one
 *   npm run build:kfc -- --refresh download it again
 *
 * Needs pdftotext (`brew install poppler`).
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { localDay } from "../src/dates.ts";
import { download } from "./download.ts";
import { makeFoods, readTable, type Names } from "./kfc.ts";
import { serializeSource } from "./sources.ts";

const PAGE_URL = "https://kfc.cz/podminky";
const TABLE_URL = "https://amrestcdn.azureedge.net/kfc-web-ordering/CZ/KFC/KFC_NH_Alergeny.pdf";
const RAW_DIR = "data/raw/kfc-cz";
const TABLE_FILE = `${RAW_DIR}/nutrition.pdf`;
const OUTPUT_FILE = "data/sources/kfc-cz.json";
const MIN_FOODS = 60;

/** Names that only make sense below their heading in the table. */
const NAMES: Names["names"] = {
  Nožička: ["Kentucky kuře, nožička", "1 ks"],
  Prsa: ["Kentucky kuře, prsa", "1 ks"],
  Žebra: ["Kentucky kuře, žebra", "1 ks"],
  Stehno: ["Kentucky kuře, stehno", "1 ks"],
  Křídlo: ["Kentucky kuře, křídlo", "1 ks"],
  "Hot & Spicy Strips": ["Hot & Spicy Strips", "1 ks"],
  "Hot Wings": ["Hot Wings", "1 ks"],
  "Sweet chilli": ["Sweet chilli omáčka"],
  BBQ: ["BBQ omáčka"],
  Česneková: ["Česneková omáčka"],
  Tatarská: ["Tatarská omáčka"],
  "Běžná porce hranolků": ["Hranolky", "Běžná porce"],
  "Velká porce hranolků": ["Hranolky", "Velká porce"],
  "Kyblík hranolků": ["Hranolky", "Kyblík"],
};
const ALIASES: Names["aliases"] = {
  hranolky: ["hranolečky", "fries"],
  "hot-spicy-strips": ["stripsy"],
  "hot-wings": ["křidélka", "křídla"],
};

if (process.argv.includes("--refresh") || !existsSync(TABLE_FILE)) {
  mkdirSync(RAW_DIR, { recursive: true });
  await download(TABLE_URL, TABLE_FILE);
}
const table = readTable(execFileSync("pdftotext", ["-layout", TABLE_FILE, "-"], { encoding: "utf8" }));
const { foods, report } = makeFoods(table.rows, { names: NAMES, aliases: ALIASES });
for (const line of [...table.report, ...report]) console.log(`  ${line}`);
for (const name of Object.keys(NAMES!)) if (!table.rows.some((row) => row.name === name)) console.log(`  NAMES has ${name}, which is gone`);
for (const id of Object.keys(ALIASES!)) if (!foods.some((food) => food.id === id)) console.log(`  ALIASES has ${id}, which is gone`);
if (foods.length < MIN_FOODS) throw new Error(`Only ${foods.length} foods found. ${OUTPUT_FILE} was not changed.`);

const output = serializeSource({
  source: "kfc-cz",
  name: "KFC",
  url: PAGE_URL,
  retrieved: localDay(statSync(TABLE_FILE).mtime),
  brand: "KFC",
  aliases: ["kentucky fried chicken"],
  foods,
});
writeFileSync(OUTPUT_FILE, output);
console.log(`Wrote ${OUTPUT_FILE}: ${foods.length} foods from ${table.rows.length} rows`);
