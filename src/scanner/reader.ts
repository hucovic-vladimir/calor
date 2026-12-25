/** Loaded only when the scanner opens. The WASM file ships with the app instead of coming from a CDN. */
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url";

prepareZXingModule({ overrides: { locateFile: () => wasmUrl } });

/** UPC-A and UPC-E codes come back as 13 digits, the same as in the food list. */
export async function readBarcode(image: ImageData): Promise<string | null> {
  const [result] = await readBarcodes(image, { formats: ["EAN13", "EAN8", "UPCA", "UPCE"], maxNumberOfSymbols: 1 });
  return result?.text ?? null;
}
