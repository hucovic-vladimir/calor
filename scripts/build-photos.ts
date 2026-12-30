/**
 * Downloads a front photo for each product in public/data/foods.json and makes
 * a small and a large copy of it.
 *
 *   npm run build:photos -- --refresh  get the list of photos first (downloads 14 GB)
 *   npm run build:photos               continue with the list from the last run
 *
 * Better run on GitHub, with the workflow in .github/workflows/photos.yml.
 *
 * The copies go to data/raw/photos/, which git ignores. Upload them with
 * `npm run upload:photos`. The photo numbers go to data/photos.json and foods.json.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import { createGunzip } from "node:zlib";
import { chromium, type Page } from "@playwright/test";
import { serializeFoodFile, withPhotos, type FoodFile, type PhotoNumbers } from "../src/foods/food-file.ts";
import { splitLines } from "./lines.ts";
import { archiveUrl, chooseFrontPhoto, listFrontPhotos, type FrontPhoto, type ProductImages } from "./photos.ts";

const DATASET_URL = "https://static.openfoodfacts.org/data/openfoodfacts-products.jsonl.gz";
const DIR = "data/raw/photos";
const INDEX_FILE = `${DIR}/index.json`;
const FOODS_FILE = "public/data/foods.json";
const NUMBERS_FILE = "data/photos.json";
/** Every product in the food list has one of these in its line: a country, or the start of its barcode. */
const HINTS = ['"en:czech-republic"', '"en:slovakia"', '"859', '"858'];
const WORKERS = 12;
const ATTEMPTS = 4;

for (const folder of ["original", "small", "large"]) mkdirSync(`${DIR}/${folder}`, { recursive: true });

const foods = JSON.parse(readFileSync(FOODS_FILE, "utf8")) as FoodFile;

/** Reads the dataset while it downloads, because unpacked it takes about 80 GB. */
async function listPhotos(): Promise<void> {
  console.log(`Reading ${DATASET_URL}`);
  const response = await fetch(DATASET_URL, { headers: { "User-Agent": "food-tracker/1.0" } });
  if (!response.ok || !response.body) throw new Error(`Download failed: HTTP ${response.status}`);
  const codes = new Set(foods.rows.map(([code]) => code));
  const found: string[] = [];
  let lines = 0;
  await pipeline(
    Readable.fromWeb(response.body as ReadableStream),
    createGunzip({ chunkSize: 1024 * 1024 }),
    async (chunks: AsyncIterable<Buffer>) => {
      for await (const line of splitLines(chunks)) {
        if (++lines % 500_000 === 0) console.log(`  ${lines} products read, ${found.length} are in the food list`);
        // Much faster than parsing every product. Has to let through everything that build-foods.ts takes.
        if (!HINTS.some((hint) => line.includes(hint))) continue;
        const { code, images } = JSON.parse(line.toString()) as { code: string; images?: ProductImages | null };
        if (codes.has(code)) found.push(JSON.stringify({ code, photos: listFrontPhotos(images ?? {}) }));
      }
    },
  );
  console.log(`${found.length} of ${codes.size} products are in the dataset, which has ${lines}.`);
  writeFileSync(`${INDEX_FILE}.part`, `[\n${found.join(",\n")}\n]\n`);
  renameSync(`${INDEX_FILE}.part`, INDEX_FILE);
}

if (process.argv.includes("--refresh")) {
  await listPhotos();
} else if (!existsSync(INDEX_FILE)) {
  throw new Error(
    "There is no list of photos yet, and making it downloads 14 GB. " +
      "Run the Photos workflow on GitHub instead, or pass --refresh to do it here.",
  );
}

const index = new Map(
  (JSON.parse(readFileSync(INDEX_FILE, "utf8")) as { code: string; photos: FrontPhoto[] }[]).map((product) => [
    product.code,
    chooseFrontPhoto(product.photos),
  ]),
);
const wanted = foods.rows.flatMap(([code]) => {
  const imgid = index.get(code);
  return imgid === undefined || imgid === null ? [] : [{ code, imgid }];
});
console.log(`${wanted.length} of ${foods.rows.length} products have a front photo.`);

/** Returns null if the archive doesn't have the photo, which happens for recent ones. */
async function getOriginal(code: string, imgid: number): Promise<Buffer | null> {
  const file = `${DIR}/original/${code}.${imgid}.jpg`;
  if (existsSync(file)) return readFileSync(file);
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(archiveUrl(code, imgid), { signal: AbortSignal.timeout(60_000) });
      if (response.status === 403 || response.status === 404) return null;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const photo = Buffer.from(await response.arrayBuffer());
      writeFileSync(`${file}.part`, photo);
      renameSync(`${file}.part`, file);
      return photo;
    } catch (error) {
      if (attempt === ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    }
  }
}

/** Runs in the browser. The small copy is a white square, so tall and wide packages line up in a list. */
async function resize(photo: string): Promise<{ small: string; large: string } | null> {
  const bitmap = await fetch(`data:image/jpeg;base64,${photo}`)
    .then((response) => response.blob())
    .then(createImageBitmap)
    .catch(() => null);
  if (!bitmap) return null;
  const draw = async (width: number, height: number, quality: number) => {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d")!;
    const scale = Math.min(width / bitmap.width, height / bitmap.height);
    const [w, h] = [bitmap.width * scale, bitmap.height * scale];
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, (width - w) / 2, (height - h) / 2, w, h);
    const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/webp", quality })).arrayBuffer());
    return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
  };
  const shrink = Math.min(1, 400 / Math.max(bitmap.width, bitmap.height));
  const size = (side: number) => Math.max(1, Math.round(side * shrink));
  return { small: await draw(144, 144, 0.7), large: await draw(size(bitmap.width), size(bitmap.height), 0.75) };
}

const numbers: PhotoNumbers = {};
const problems = { missing: 0, unreadable: 0, failed: 0 };
let done = 0;

async function work(page: Page, queue: typeof wanted): Promise<void> {
  for (let item = queue.pop(); item; item = queue.pop()) {
    const { code, imgid } = item;
    const files = { small: `${DIR}/small/${code}.${imgid}.webp`, large: `${DIR}/large/${code}.${imgid}.webp` };
    try {
      if (!existsSync(files.small) || !existsSync(files.large)) {
        const original = await getOriginal(code, imgid);
        const copies = original && (await page.evaluate(resize, original.toString("base64")));
        if (!copies) {
          problems[original ? "unreadable" : "missing"]++;
          continue;
        }
        writeFileSync(files.large, Buffer.from(copies.large, "base64"));
        writeFileSync(files.small, Buffer.from(copies.small, "base64"));
      }
      numbers[code] = imgid;
    } catch (error) {
      problems.failed++;
      if (problems.failed <= 5) console.log(`  ${code}: ${(error as Error).message}`);
    } finally {
      if (++done % 1000 === 0) console.log(`  ${done} of ${wanted.length}`);
    }
  }
}

const browser = await chromium.launch();
const queue = [...wanted];
await Promise.all(Array.from({ length: WORKERS }, async () => work(await browser.newPage(), queue)));
await browser.close();

const count = Object.keys(numbers).length;
console.log(`Ready: ${count}. Not in the archive: ${problems.missing}. Unreadable: ${problems.unreadable}. Failed: ${problems.failed}.`);
if (problems.failed > 0) throw new Error("Some photos failed. Nothing was changed. Run this again to continue.");

// Keep the photo from an earlier run if the new one isn't in the archive yet, or the product wasn't listed.
const previous = JSON.parse(readFileSync(NUMBERS_FILE, "utf8")) as PhotoNumbers;
let kept = 0;
for (const [code] of foods.rows) {
  const imgid = previous[code];
  if (imgid === undefined || numbers[code] !== undefined || index.get(code) === null) continue;
  numbers[code] = imgid;
  kept++;
}
console.log(`Kept from an earlier run: ${kept}. Total: ${Object.keys(numbers).length}.`);

const sorted = Object.keys(numbers).sort();
writeFileSync(NUMBERS_FILE, `{\n${sorted.map((code) => `"${code}":${numbers[code]}`).join(",\n")}\n}\n`);
writeFileSync(FOODS_FILE, serializeFoodFile(foods.version, withPhotos(foods.rows, numbers), foods.czech));
console.log(`Wrote ${NUMBERS_FILE} and ${FOODS_FILE}. Next: npm run upload:photos`);
