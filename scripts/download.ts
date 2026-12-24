import { createWriteStream, renameSync } from "node:fs";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";

/** Downloads to a `.part` file first, so an interrupted run never leaves a broken file behind. */
export async function download(url: string, path: string): Promise<void> {
  console.log(`Downloading ${url}`);
  const response = await fetch(url, { headers: { "User-Agent": "food-tracker/1.0" } });
  if (!response.ok || !response.body) throw new Error(`Download failed: HTTP ${response.status}`);

  const expected = Number(response.headers.get("content-length")) || null;
  let received = 0;
  let nextReport = 100_000_000;
  const progress = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      received += chunk.length;
      if (received >= nextReport) {
        const total = expected ? ` of ${Math.round(expected / 1_000_000)}` : "";
        console.log(`  ${Math.round(received / 1_000_000)}${total} MB`);
        nextReport += 100_000_000;
      }
      done(null, chunk);
    },
  });

  const partial = `${path}.part`;
  await pipeline(Readable.fromWeb(response.body as ReadableStream), progress, createWriteStream(partial));
  if (expected !== null && received !== expected) {
    throw new Error(`Download incomplete: got ${received} of ${expected} bytes`);
  }
  renameSync(partial, path);
}
