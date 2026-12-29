import { describe, expect, it } from "vitest";
import { countWords, getReadingMinutes } from "./readingMinutes.ts";

describe("countWords", () => {
  it("counts words, not marks", () => {
    expect(countWords("The ink is still wet.")).toBe(5);
    expect(countWords(" … — !\n\n")).toBe(0);
  });

  it("finds words in scripts without spaces", () => {
    expect(countWords("春になると川は一通の手紙を返す。")).toBeGreaterThan(5);
    expect(countWords("ทุกฤดูใบไม้ผลิแม่น้ำจะคืนจดหมาย")).toBeGreaterThan(3);
  });
});

describe("getReadingMinutes", () => {
  it("rounds up, and is 0 only without words", () => {
    expect(getReadingMinutes("")).toBe(0);
    expect(getReadingMinutes("One")).toBe(1);
    expect(getReadingMinutes("word ".repeat(220))).toBe(1);
    expect(getReadingMinutes("word ".repeat(221))).toBe(2);
  });
});
