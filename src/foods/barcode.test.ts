import { describe, expect, it } from "vitest";
import { parseBarcode } from "./barcode.ts";

describe("parseBarcode", () => {
  it("reads EAN-13 and EAN-8, with or without spaces", () => {
    expect(parseBarcode("8594001021642")).toBe("8594001021642");
    expect(parseBarcode(" 8 594001 021642 ")).toBe("8594001021642");
    expect(parseBarcode("40084107")).toBe("40084107");
  });
  it("treats a UPC-A code and its EAN-13 form as the same", () => {
    expect(parseBarcode("036000291452")).toBe("0036000291452");
    expect(parseBarcode("0036000291452")).toBe("0036000291452");
  });
  it("refuses typing mistakes and other numbers", () => {
    for (const text of ["", "8594001021643", "859400102164", "123", "85940010216420", "abc", "8594001021x42"]) {
      expect(parseBarcode(text), text).toBeNull();
    }
  });
});
