import { describe, expect, it } from "vitest";
import { getFieldDrop, getGap } from "./fieldDrop.ts";
import type { RowBox } from "./fieldDrop.ts";

const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });
const row = (top: number, height: number, ...ids: string[]): RowBox => ({
  box: box(100, top, 800, height),
  isText: false,
  fields: ids.map((id, index) => ({ id, box: box(100 + (index * 840) / ids.length, top, 840 / ids.length - 40, height) })),
});

const rows = [row(0, 100, "a"), row(120, 200, "b", "c"), { ...row(340, 400, "text"), isText: true }, row(760, 40, "d", "e", "f", "g")];
const page = { isRtl: false, isStacked: false };
const dropAt = (x: number, y: number, dragged = { id: "a", isPicture: false }, isRtl = false) => {
  const drop = getFieldDrop(rows, { x, y }, dragged, { ...page, isRtl });
  return drop && `${drop.place} ${drop.anchorId}`;
};

describe("getFieldDrop", () => {
  it("makes a row of its own near the edges of a row, and in the gaps", () => {
    expect(dropAt(500, 5)).toBe("above a");
    expect(dropAt(500, 95)).toBe("below a");
    expect(dropAt(700, 350)).toBe("above text");
    expect(dropAt(500, 110)).toBe("above b");
    expect(dropAt(500, 2000)).toBe("below d");
    expect(getFieldDrop([], { x: 1, y: 1 }, { id: "a", isPicture: false }, page)).toBeNull();
  });

  it("goes above or below the row beside it in the margins, where the dots are", () => {
    expect(dropAt(80, 200)).toBe("above b");
    expect(dropAt(80, 240)).toBe("below b");
    expect(dropAt(950, 700)).toBe("below text");
  });

  it("goes above and below where fields stand below each other", () => {
    const stacked = [
      { ...row(0, 300, "a", "b", "c"), fields: ["a", "b", "c"].map((id, index) => ({ id, box: box(100, index * 100, 800, 90) })) },
      row(320, 100, "d"),
      row(440, 100, "e"),
    ];
    const at = (y: number) => {
      const drop = getFieldDrop(stacked, { x: 500, y }, { id: "e", isPicture: false }, { ...page, isStacked: true });
      return drop && `${drop.place} ${drop.anchorId}`;
    };
    expect([10, 105, 145, 185, 295].map(at)).toEqual(["above a", "before b", "swap b", "after b", "below a"]);
    expect([360, 380].map(at)).toEqual(["above d", "below d"]);
  });

  it("leaves out the picture that a text goes around", () => {
    const picture: RowBox = { ...row(0, 300, "p"), box: box(100, 0, 300, 300), side: "left" };
    const beside = [picture, { ...row(0, 400, "text"), isText: true }];
    const at = (x: number, id: string) => getFieldDrop(beside, { x, y: 200 }, { id, isPicture: id === "p" }, page);

    expect(at(500, "a")).toMatchObject({ anchorId: "text", place: "before", mark: { left: 420, width: 480 } });
    expect(at(200, "a")?.anchorId).toBe("p");
    expect(at(850, "p")).toMatchObject({ anchorId: "text", place: "wrapEnd" });
  });

  it("goes beside a field that's alone in its row", () => {
    expect(dropAt(200, 50, { id: "d", isPicture: false })).toBe("before a");
    expect(dropAt(800, 50, { id: "d", isPicture: false })).toBe("after a");
  });

  it("goes between fields near their sides, and swaps in their middle", () => {
    expect(dropAt(120, 220)).toBe("before b");
    expect(dropAt(290, 220)).toBe("swap b");
    expect(dropAt(470, 220)).toBe("after b");
    expect(dropAt(515, 220)).toBe("before c");
    expect(dropAt(120, 220, { id: "c", isPicture: false })).toBe("swap b");
    // Four are the most
    expect(dropAt(105, 780)).toBe("swap d");
  });

  it("puts a picture beside a text", () => {
    const picture = { id: "p", isPicture: true };
    expect(dropAt(150, 500, picture)).toBe("wrapStart text");
    expect(dropAt(850, 500, picture)).toBe("wrapEnd text");
    expect(dropAt(400, 500, picture)).toBe("before text");
    expect(dropAt(150, 500)).toBe("before text");
  });

  it("turns the sides around where the entry is read from right to left", () => {
    expect(dropAt(200, 50, { id: "d", isPicture: false }, true)).toBe("after a");
    expect(dropAt(120, 220, { id: "a", isPicture: false }, true)).toBe("after b");
    expect(dropAt(150, 500, { id: "p", isPicture: true }, true)).toBe("wrapEnd text");
  });
});

describe("getGap", () => {
  const list = box(100, 0, 800, 800);

  it("is there between two rows and above the first", () => {
    expect(getGap(rows, list, { x: 300, y: 112 })).toEqual({ belowId: "a", x: 500, y: 110 });
    expect(getGap(rows, list, { x: 300, y: -5 })).toEqual({ belowId: null, x: 500, y: -12 });
    expect(getGap(rows, list, { x: 300, y: 200 })).toBeNull();
    expect(getGap(rows, list, { x: 50, y: 110 })).toBeNull();
    expect(getGap(rows, list, { x: 300, y: 900 })).toBeNull();
    expect(getGap([], list, { x: 300, y: 110 })).toBeNull();
  });

  it("finds its way around a picture with text beside it", () => {
    const text = (id: string, top: number, height: number) => ({ ...row(top, height, id), isText: true });
    const picture: RowBox = { ...row(0, 300, "p"), box: box(100, 0, 300, 300), side: "left" };
    const beside = [picture, text("t1", 0, 100), text("t2", 124, 100), row(330, 50, "d")];

    expect(getGap(beside, list, { x: 700, y: 112 })).toEqual({ belowId: "t1", x: 650, y: 112 });
    expect(getGap(beside, list, { x: 700, y: 315 })).toEqual({ belowId: "t2", x: 500, y: 315 });
    // Below the shorter texts there's still the picture
    expect(getGap(beside, list, { x: 700, y: 240 })).toBeNull();
    // Nothing goes between a picture and the text beside it
    expect(getGap(beside, list, { x: 200, y: 150 })).toBeNull();
  });
});
