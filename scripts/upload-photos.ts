/**
 * Uploads the photos made by `npm run build:photos` to Azure Storage. Photos
 * that are already there are skipped, so it can be run again after a failure.
 *
 *   npm run upload:photos
 *
 * Needs a file named `photos-upload.local` with one line, PHOTOS_UPLOAD_URL=...,
 * holding the container's address with an access signature. Git ignores that file.
 */
import { readdirSync, readFileSync } from "node:fs";
import { PHOTOS_URL } from "../src/photos.ts";

const DIR = "data/raw/photos";
const WORKERS = 24;
const ATTEMPTS = 4;

const secret = process.env.PHOTOS_UPLOAD_URL?.trim();
if (!secret) throw new Error("PHOTOS_UPLOAD_URL is missing. See the comment at the top of this script.");
const target = new URL(secret);
if (`${target.origin}${target.pathname}` !== PHOTOS_URL) {
  throw new Error(`The upload address is for ${target.origin}${target.pathname}, but the app uses ${PHOTOS_URL}.`);
}

/** Never includes the address in an error, because it holds the signature. */
async function send(path: string, parameters: Record<string, string>, init?: RequestInit): Promise<Response> {
  const url = new URL(target);
  url.pathname += path;
  for (const [name, value] of Object.entries(parameters)) url.searchParams.set(name, value);
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(60_000) }).catch(() => null);
    if (response?.ok) return response;
    const retry = !response || response.status === 429 || response.status >= 500;
    if (!retry || attempt === ATTEMPTS) {
      throw new Error(`Azure answered ${response ? `HTTP ${response.status}` : "nothing"} for ${path || "the photo list"}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
  }
}

const uploaded = new Set<string>();
let marker = "";
do {
  const list = await (await send("", { restype: "container", comp: "list", ...(marker && { marker }) })).text();
  for (const [, name] of list.matchAll(/<Name>([^<]+)<\/Name>/g)) uploaded.add(name!);
  marker = /<NextMarker>([^<]+)<\/NextMarker>/.exec(list)?.[1] ?? "";
} while (marker);

const numbers = JSON.parse(readFileSync("data/photos.json", "utf8")) as Record<string, number>;
const used = new Set(Object.entries(numbers).map(([code, imgid]) => `${code}.${imgid}.webp`));
const queue = ["small", "large"]
  .flatMap((size) => readdirSync(`${DIR}/${size}`).filter((file) => used.has(file)).map((file) => `${size}/${file}`))
  .filter((name) => !uploaded.has(name));
console.log(`${uploaded.size} photos are already there. Uploading ${queue.length}.`);

const total = queue.length;
async function work(): Promise<void> {
  for (let name = queue.pop(); name; name = queue.pop()) {
    await send(`/${name}`, {}, {
      method: "PUT",
      headers: {
        "x-ms-blob-type": "BlockBlob",
        "x-ms-blob-content-type": "image/webp",
        // A newer photo gets a new name, so these never change.
        "x-ms-blob-cache-control": "public, max-age=31536000, immutable",
      },
      body: readFileSync(`${DIR}/${name}`),
    });
    if (queue.length % 2000 === 0) console.log(`  ${total - queue.length} of ${total}`);
  }
}
await Promise.all(Array.from({ length: WORKERS }, work));
console.log("Done.");
