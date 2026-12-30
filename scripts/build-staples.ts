/**
 * Builds data/sources/base.json: everyday foods such as fruit, vegetables
 * and meat, which Open Food Facts barely covers. Values come from USDA
 * FoodData Central (SR Legacy, public domain); the list of foods and their
 * Czech names is data/staples-source.json.
 *
 *   npm run build:staples
 *
 * Only needed after editing that list: SR Legacy itself no longer changes.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { localDay } from "../src/dates.ts";
import { download } from "./download.ts";
import { runDuckDb } from "./duckdb.ts";
import { serializeSource } from "./sources.ts";
import { buildStaples, type StapleSource, type UsdaFood } from "./staples.ts";

const DATASET = "FoodData_Central_sr_legacy_food_csv_2018-04";
const SOURCE_URL = `https://fdc.nal.usda.gov/fdc-datasets/${DATASET}.zip`;
const RAW_DIR = "data/raw/usda";
const ZIP_FILE = `${RAW_DIR}/${DATASET}.zip`;
const FOODS_FILE = `${RAW_DIR}/foods.json`;
const OUTPUT_FILE = "data/sources/base.json";

mkdirSync(RAW_DIR, { recursive: true });
if (!existsSync(ZIP_FILE)) await download(SOURCE_URL, ZIP_FILE);
execFileSync("unzip", ["-q", "-o", "-j", ZIP_FILE, `${DATASET}/food.csv`, `${DATASET}/food_nutrient.csv`, `${DATASET}/food_portion.csv`, "-d", RAW_DIR]);

runDuckDb(`
  CREATE TABLE portions AS
  SELECT fdc_id, list({ label: modifier, count: CAST(amount AS DOUBLE), grams: CAST(gram_weight AS DOUBLE) } ORDER BY id) AS portions
  FROM read_csv('${RAW_DIR}/food_portion.csv', all_varchar=true)
  WHERE CAST(amount AS DOUBLE) > 0
  GROUP BY fdc_id;
  COPY (
    SELECT
      CAST(food.fdc_id AS INTEGER) AS "fdcId",
      food.description,
      max(CAST(amount AS DOUBLE)) FILTER (nutrient_id = '1008') AS kcal,
      max(CAST(amount AS DOUBLE)) FILTER (nutrient_id = '1003') AS protein,
      max(CAST(amount AS DOUBLE)) FILTER (nutrient_id = '1005') AS carbs,
      max(CAST(amount AS DOUBLE)) FILTER (nutrient_id = '1079') AS fibre,
      max(CAST(amount AS DOUBLE)) FILTER (nutrient_id = '1004') AS fat,
      portions
    FROM read_csv('${RAW_DIR}/food.csv', all_varchar=true) food
    JOIN read_csv('${RAW_DIR}/food_nutrient.csv', all_varchar=true) nutrient USING (fdc_id)
    LEFT JOIN portions USING (fdc_id)
    GROUP BY ALL
  ) TO '${FOODS_FILE}' (FORMAT json, ARRAY true);
`);

const sources = JSON.parse(readFileSync("data/staples-source.json", "utf8")) as StapleSource[];
const usdaFoods = JSON.parse(readFileSync(FOODS_FILE, "utf8")) as UsdaFood[];
const foods = buildStaples(sources, usdaFoods);

const output = serializeSource({
  source: "base",
  name: "USDA FoodData Central",
  url: "https://fdc.nal.usda.gov",
  retrieved: localDay(),
  basic: true,
  foods,
});
mkdirSync("data/sources", { recursive: true });
writeFileSync(OUTPUT_FILE, output);
console.log(`Wrote ${OUTPUT_FILE}: ${foods.length} foods`);
