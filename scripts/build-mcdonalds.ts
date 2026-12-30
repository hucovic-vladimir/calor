/**
 * Builds data/sources/mcdonalds-cz.json from the product pages of mcdonalds.cz.
 *
 *   npm run build:mcdonalds              reuse the downloaded pages if there are any
 *   npm run build:mcdonalds -- --refresh download them again, one per second
 *
 * Only names and nutrition values are used, never pictures or descriptions.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { localDay } from "../src/dates.ts";
import { download } from "./download.ts";
import { readMenu, readPage } from "./mcdonalds.ts";
import { serializeSource } from "./sources.ts";

const MENU_URL = "https://www.mcdonalds.cz/menu/";
const SITEMAP_URL = "https://www.mcdonalds.cz/sitemap.xml";
const RAW_DIR = "data/raw/mcdonalds-cz";
const SITEMAP_FILE = `${RAW_DIR}/sitemap.xml`;
const OUTPUT_FILE = "data/sources/mcdonalds-cz.json";
const MIN_FOODS = 80;

/** Pages that would only repeat other foods. */
const SKIPPED: Record<string, string> = {
  "vyhodne-nabidky/": "menus, log what's in them instead",
  "happy-meal/hranolky-1": "the same as Hranolky, Malé",
  "happy-meal/chicken-nuggets-1": "the same as Chicken McNuggets, 4 ks",
};
const ALIASES: Record<string, string[]> = {
  "big-mac": ["bigmac"],
  "chicken-mcnuggets": ["nugety", "nuggety", "nugetky"],
  "chicken-strips": ["stripsy"],
  hranolky: ["hranolečky", "fries"],
};

if (process.argv.includes("--refresh")) rmSync(RAW_DIR, { recursive: true, force: true });
mkdirSync(`${RAW_DIR}/pages`, { recursive: true });
if (!existsSync(SITEMAP_FILE)) await download(SITEMAP_URL, SITEMAP_FILE);
const slugs = Array.from(readFileSync(SITEMAP_FILE, "utf8").matchAll(/<loc>([^<]+)<\/loc>/g), (match) => match[1]!)
  .filter((url) => url.startsWith(MENU_URL))
  .map((url) => url.slice(MENU_URL.length).replace(/\/$/, ""))
  .filter((slug) => slug.includes("/"))
  .sort();

const report: string[] = [];
const pages = [];
for (const slug of slugs) {
  const skipped = Object.entries(SKIPPED).find(([start]) => slug.startsWith(start));
  if (skipped) {
    report.push(`${slug}: left out, ${skipped[1]}`);
    continue;
  }
  const file = `${RAW_DIR}/pages/${slug.replace("/", "__")}.html`;
  if (!existsSync(file)) {
    await download(`${MENU_URL}${slug}/`, file);
    await wait(1000);
  }
  pages.push(readPage(slug, readFileSync(file, "utf8")));
}

const menu = readMenu(pages, ALIASES);
for (const line of [...report, ...menu.report]) console.log(`  ${line}`);
for (const id of Object.keys(ALIASES)) if (!menu.foods.some((food) => food.id === id)) console.log(`  ALIASES has ${id}, which is gone`);
if (menu.foods.length < MIN_FOODS) throw new Error(`Only ${menu.foods.length} foods found. ${OUTPUT_FILE} was not changed.`);

const output = serializeSource({
  source: "mcdonalds-cz",
  name: "McDonald's",
  url: MENU_URL,
  retrieved: localDay(statSync(SITEMAP_FILE).mtime),
  brand: "McDonald's",
  aliases: ["mekáč", "mcdo"],
  foods: menu.foods,
});
writeFileSync(OUTPUT_FILE, output);
console.log(`Wrote ${OUTPUT_FILE}: ${menu.foods.length} foods from ${slugs.length} pages`);
