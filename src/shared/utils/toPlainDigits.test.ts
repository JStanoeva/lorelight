import { describe, expect, it } from "vitest";
import { toPlainDigits } from "./toPlainDigits.ts";

describe("toPlainDigits", () => {
  it("reads the digits of every script", () => {
    for (const text of ["0123456789", "٠١٢٣٤٥٦٧٨٩", "۰۱۲۳۴۵۶۷۸۹", "०१२३४५६७८९", "๐๑๒๓๔๕๖๗๘๙", "０１２３４５６７８９", "𝟬𝟭𝟮𝟯𝟰𝟱𝟲𝟳𝟴𝟵"]) {
      expect(toPlainDigits(text), text).toBe("0123456789");
    }
  });

  it("leaves everything else out", () => {
    expect(toPlainDigits(" 4a7-6 ")).toBe("476");
    expect(toPlainDigits("四百")).toBe("");
  });
});
