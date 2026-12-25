import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { prepareZXingModule, writeBarcode, type WriterOptions } from "zxing-wasm/writer";

const wasm = readFileSync("node_modules/zxing-wasm/dist/writer/zxing_writer.wasm");
prepareZXingModule({ overrides: { wasmBinary: new Uint8Array(wasm).buffer } });

type Format = NonNullable<WriterOptions["format"]>;

/**
 * Replaces the rear camera with a portrait video, like an iPhone's, that shows
 * a real barcode. The app's own scanner has to read it.
 */
export async function fakeCamera(page: Page, code: string, format: Format = "EAN13"): Promise<void> {
  const { image, error } = await writeBarcode(code, { format, scale: 3, addQuietZones: true });
  if (!image) throw new Error(error);
  const source = `data:image/png;base64,${Buffer.from(await image.arrayBuffer()).toString("base64")}`;
  await page.addInitScript((src) => {
    const tracks: MediaStreamTrack[] = [];
    (window as any).cameraTracks = tracks;
    const getUserMedia = async () => {
      const barcode = new Image();
      barcode.src = src;
      await barcode.decode();
      const canvas = document.createElement("canvas");
      Object.assign(canvas, { width: 1080, height: 1920 });
      const context = canvas.getContext("2d")!;
      const draw = () => {
        context.fillStyle = "#b8ab98";
        context.fillRect(0, 0, 1080, 1920);
        context.drawImage(barcode, (1080 - barcode.width) / 2, (1920 - barcode.height) / 2);
      };
      draw();
      setInterval(draw, 50);
      const stream = canvas.captureStream(20);
      tracks.push(...stream.getTracks());
      return stream;
    };
    // On the prototype, because WebKit can recreate `navigator.mediaDevices` and lose what was set on it.
    Object.defineProperty(Navigator.prototype, "mediaDevices", { value: { getUserMedia } });
  }, source);
}

/** Whether each camera track started so far is "live" or "ended". */
export const cameraStates = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as any).cameraTracks.map((track: MediaStreamTrack) => track.readyState));
