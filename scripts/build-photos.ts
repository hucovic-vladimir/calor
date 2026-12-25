/**
 * Downloads a front photo for each product in public/data/foods.json and makes
 * a small and a large copy of it.
 *
 *   npm run build:photos -- --refresh  get the list of photos first (downloads 8 GB)
 *   npm run build:photos               continue with the list from the last run
 *
 * Better run on GitHub, with the workflow in .github/workflows/photos.yml.
 *
 * The copies go to data/raw/photos/, which git ignores. Upload them with
 * `npm run upload:photos`. The photo numbers go to data/photos.json and foods.json.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import { serializeFoodFile, withPhotos, type FoodFile, type PhotoNumbers } from "../src/foods/food-file.ts";
import { download } from "./download.ts";
import { runDuckDb } from "./duckdb.ts";
import { archiveUrl, chooseFrontPhoto, type FrontPhoto } from "./photos.ts";

const DATASET_URL = "https://huggingface.co/datasets/openfoodfacts/product-database/resolve/main/food.parquet";
const DIR = "data/raw/photos";
const DATASET_FILE = `${DIR}/food.parquet`;
const INDEX_FILE = `${DIR}/index.json`;
const FOODS_FILE = "public/data/foods.json";
const NUMBERS_FILE = "data/photos.json";
const WORKERS = 12;
const ATTEMPTS = 4;

for (const folder of ["original", "small", "large"]) mkdirSync(`${DIR}/${folder}`, { recursive: true });

if (process.argv.includes("--refresh")) {
  // As one file, because reading it in parts takes more requests than the host allows.
  if (!existsSync(DATASET_FILE)) await download(DATASET_URL, DATASET_FILE);
  runDuckDb(`
    COPY (
      SELECT code, list_transform(
        list_filter(images, lambda x: x.key LIKE 'front%'),
        lambda x: {key: x.key, imgid: x.imgid, uploaded: x.uploaded_t}
      ) AS photos
      FROM read_parquet('${DATASET_FILE}')
      WHERE list_contains(countries_tags, 'en:czech-republic')
    ) TO '${INDEX_FILE}.part' (FORMAT json, ARRAY true);
  `);
  renameSync(`${INDEX_FILE}.part`, INDEX_FILE);
  rmSync(DATASET_FILE);
} else if (!existsSync(INDEX_FILE)) {
  throw new Error(
    "There is no list of photos yet, and making it downloads 8 GB. " +
      "Run the Photos workflow on GitHub instead, or pass --refresh to do it here.",
  );
}

const index = new Map(
  (JSON.parse(readFileSync(INDEX_FILE, "utf8")) as { code: string; photos: FrontPhoto[] | null }[]).map((product) => [
    product.code,
    chooseFrontPhoto(product.photos ?? []),
  ]),
);
const foods = JSON.parse(readFileSync(FOODS_FILE, "utf8")) as FoodFile;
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

const sorted = Object.keys(numbers).sort();
writeFileSync(NUMBERS_FILE, `{\n${sorted.map((code) => `"${code}":${numbers[code]}`).join(",\n")}\n}\n`);
writeFileSync(FOODS_FILE, serializeFoodFile(foods.version, withPhotos(foods.rows, numbers)));
console.log(`Wrote ${NUMBERS_FILE} and ${FOODS_FILE}. Next: npm run upload:photos`);
