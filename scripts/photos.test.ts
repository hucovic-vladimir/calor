import { describe, expect, it } from "vitest";
import { archiveUrl, chooseFrontPhoto } from "./photos.ts";

const photo = (key: string, imgid: number | null, uploaded = 1) => ({ key, imgid, uploaded });

describe("chooseFrontPhoto", () => {
  it("prefers Czech, then Slovak, then the newest", () => {
    expect(chooseFrontPhoto([photo("front_en", 1, 9), photo("front_sk", 2), photo("front_cs", 3)])).toBe(3);
    expect(chooseFrontPhoto([photo("front_en", 1, 9), photo("front_sk", 2)])).toBe(2);
    expect(chooseFrontPhoto([photo("front_de", 1, 5), photo("front_en", 2, 9), photo("front_fr", 3, 7)])).toBe(2);
  });
  it("copes with missing photos and numbers", () => {
    expect(chooseFrontPhoto([])).toBeNull();
    expect(chooseFrontPhoto([photo("front_cs", null), photo("front_en", 0)])).toBe(0);
  });
});

describe("archiveUrl", () => {
  const base = "https://openfoodfacts-images.s3.eu-west-3.amazonaws.com/data";
  it("splits the barcode into folders, padded to 13 digits", () => {
    expect(archiveUrl("8594001021758", 4)).toBe(`${base}/859/400/102/1758/4.400.jpg`);
    expect(archiveUrl("00031064", 1)).toBe(`${base}/000/000/003/1064/1.400.jpg`);
  });
});
