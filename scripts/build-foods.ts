/**
 * Builds public/data/foods.json from the Open Food Facts export.
 *
 *   npm run build:foods              reuse the downloaded export if there is one
 *   npm run build:foods -- --refresh download it again (about 1.6 GB)
 *
 * Needs the DuckDB command line tool: brew install duckdb
 */
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { serializeFoodFile, withPhotos, type PhotoNumbers } from "../src/foods/food-file.ts";
import { cleanProducts, type RawProduct } from "./clean-foods.ts";
import { download } from "./download.ts";
import { runDuckDb } from "./duckdb.ts";

const SOURCE_URL = "https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz";
const RAW_DIR = "data/raw";
const RAW_FILE = `${RAW_DIR}/en.openfoodfacts.org.products.csv.gz`;
const PRODUCTS_FILE = `${RAW_DIR}/czech-foods.json`;
const COUNTS_FILE = `${RAW_DIR}/czech-foods-counts.json`;
const PHOTOS_FILE = "data/photos.json"; // Written by build-photos.ts
const OUTPUT_FILE = "public/data/foods.json";
const MIN_CZECH = 15_000;

// Slovak shops sell mostly the same products. Barcodes that start with 859 or
// 858 were issued in Czechia or Slovakia, so they add products nobody has
// marked yet, but also some that are only made here and sold elsewhere.
//
// `store_rejects` skips unreadable lines like `ignore_errors` does, but also
// records them, so the report can show if any were lost.
const SQL = `
  CREATE TABLE products AS
  SELECT
    code,
    product_name AS name,
    brands AS brand,
    "energy-kcal_100g" AS kcal,
    "energy-kj_100g" AS kj,
    energy_100g AS energy,
    proteins_100g AS protein,
    carbohydrates_100g AS carbs,
    fat_100g AS fat,
    quantity,
    serving_size AS serving,
    categories_tags AS categories,
    last_modified_t AS modified,
    coalesce(countries_tags LIKE '%en:czech-republic%', false) AS czech
  FROM read_csv('${RAW_FILE}', delim='\\t', header=true, quote='', all_varchar=true, store_rejects=true)
  WHERE countries_tags LIKE '%en:czech-republic%'
    OR countries_tags LIKE '%en:slovakia%'
    OR (length(code) = 13 AND (code LIKE '859%' OR code LIKE '858%'));
  COPY products TO '${PRODUCTS_FILE}' (FORMAT json, ARRAY true);
  COPY (SELECT count(DISTINCT line) AS unreadable FROM reject_errors) TO '${COUNTS_FILE}' (FORMAT json, ARRAY true);
`;

const number = new Intl.NumberFormat("en-US");
const line = (label: string, value: number | string): void =>
  console.log(`  ${label.padEnd(34)}${(typeof value === "number" ? number.format(value) : value).padStart(12)}`);
const megabytes = (bytes: number): string => `${(bytes / 1_000_000).toFixed(2)} MB`;

mkdirSync(RAW_DIR, { recursive: true });
if (process.argv.includes("--refresh") || !existsSync(RAW_FILE)) {
  await download(SOURCE_URL, RAW_FILE);
} else {
  const downloaded = statSync(RAW_FILE).mtime.toLocaleDateString("sv-SE");
  console.log(`Using the export downloaded on ${downloaded}. Pass --refresh for a new one.`);
}

console.log("Filtering with DuckDB...");
rmSync(PRODUCTS_FILE, { force: true });
runDuckDb(SQL);
const products = JSON.parse(readFileSync(PRODUCTS_FILE, "utf8")) as RawProduct[];
const [counts] = JSON.parse(readFileSync(COUNTS_FILE, "utf8")) as { unreadable: number }[];

const { rows: cleaned, czech, dropped, kcalFromKj, kjEnteredAsKcal } = cleanProducts(products);
const photos = JSON.parse(readFileSync(PHOTOS_FILE, "utf8")) as PhotoNumbers;
const rows = withPhotos(cleaned, photos);

console.log("\nMatched");
line("Marked for Czechia", products.filter((product) => product.czech).length);
line("Slovakia, or barcode 859 or 858", products.filter((product) => !product.czech).length);
line("Unreadable lines, whole export", counts?.unreadable ?? 0);
console.log("Dropped");
for (const [reason, count] of Object.entries(dropped)) line(reason, count);
console.log("Corrected");
line("kcal calculated from kJ", kcalFromKj);
line("kJ entered as kcal", kjEnteredAsKcal.length);
for (const fix of kjEnteredAsKcal) console.log(`    ${fix.before} -> ${fix.after}  ${fix.name}`);
console.log("Gaps in what's kept");
line("no brand", rows.filter((row) => row[2] === null).length);
line("no protein value", rows.filter((row) => row[4] === null).length);
line("no carbs value", rows.filter((row) => row[5] === null).length);
line("no fat value", rows.filter((row) => row[6] === null).length);
line("macros add up to over 105 g", rows.filter((row) => (row[4] ?? 0) + (row[5] ?? 0) + (row[6] ?? 0) > 105).length);

console.log("Sizes");
line("g or ml known", rows.filter((row) => row[8]).length);
line("package", rows.filter((row) => row[9]).length);
line("piece of a multipack", rows.filter((row) => row[10]).length);
line("serving", rows.filter((row) => row[11]).length);
line("Photos", rows.filter((row) => typeof row[7] === "number").length);

// Checked before writing, so a bad filter can't replace a good file.
if (czech < MIN_CZECH) {
  throw new Error(
    `Only ${czech} products marked for Czechia remain, expected at least ${MIN_CZECH}. ` +
      `The country filter is probably wrong. ${OUTPUT_FILE} was not changed.`,
  );
}

const version = new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD
const output = serializeFoodFile(version, rows, czech);
mkdirSync("public/data", { recursive: true });
writeFileSync(OUTPUT_FILE, output);

console.log("Result");
line("Products", rows.length);
line("of them marked for Czechia", czech);
line("File size", megabytes(Buffer.byteLength(output)));
line("Compressed (gzip)", megabytes(gzipSync(output).length));
line("Data version", version);
console.log(`\nWrote ${OUTPUT_FILE}`);
