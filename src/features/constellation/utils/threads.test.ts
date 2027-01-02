import { describe, expect, it } from "vitest";
import { LORE_CATEGORIES } from "../../lore/constants/categories.ts";
import type { Point, Thread } from "./threads.ts";
import { buildThreads } from "./threads.ts";

const PIN_WIDTH = 254;
const WIDTHS: Record<number, number> = { 1: 350, 2: 692, 3: 1168 };

// "a" to "f" hang row by row, 325 pixels below each other
function hang(categories: string[], columnCount: number, heights: number[] = []) {
  const width = WIDTHS[columnCount];
  const step = columnCount === 3 ? 361 : 332;
  const entries = categories.map((category, index) => ({ id: String.fromCharCode(97 + index), category }));
  const pins: Record<string, Point> = {};
  entries.forEach(({ id }, index) => {
    const column = index % columnCount;
    pins[id] = {
      x: width / 2 + (column - (columnCount - 1) / 2) * step,
      y: 60 + Math.floor(index / columnCount) * 325 + (heights[index] ?? 0),
    };
  });
  return { entries, places: { width, pinWidth: PIN_WIDTH, pins } };
}

function build(categories: string[], columnCount: number, heights?: number[]) {
  const { entries, places } = hang(categories, columnCount, heights);
  return { threads: buildThreads(entries, places), pins: places.pins };
}

// The long way down of each part
function getVerticals(threads: Thread[]) {
  return threads.flatMap(({ parts }) => parts.filter((part) => part.length === 4).map((part) => part[1].x));
}

describe("buildThreads", () => {
  it("joins the entries of a category from star to star, in their order", () => {
    const { threads, pins } = build(["location", "character", "artifact", "character", "location", "artifact"], 3);

    expect(threads.map(({ category }) => category)).toEqual(["location", "character", "artifact"]);
    expect(threads.map(({ parts }) => parts.map((part) => [part[0], part[part.length - 1]]))).toEqual([
      [[pins.a, pins.e]],
      [[pins.b, pins.d]],
      [[pins.c, pins.f]],
    ]);
  });

  it("draws nothing for a category with one entry, or before the board is measured", () => {
    const { entries } = hang(["location", "location"], 2);

    expect(build(["location", "character"], 2).threads).toEqual([]);
    expect(buildThreads(entries, null)).toEqual([]);
  });

  it("puts unknown categories on the thread of Other", () => {
    expect(build(["other", "a category from the future"], 2).threads.map(({ category }) => category)).toEqual(["other"]);
  });

  it("runs down between the cards, never behind them", () => {
    const { threads, pins } = build(["history", "other", "history", "history", "flora", "history", "history"], 3);
    const cardHalf = PIN_WIDTH / 2;

    getVerticals(threads).forEach((x) => {
      Object.values(pins).forEach((pin) => expect(Math.abs(pin.x - x)).toBeGreaterThan(cardHalf));
    });
  });

  it("passes above the stars of the same row", () => {
    const { threads, pins } = build(["magic", "flora", "magic"], 3, [37, 8, 36]);

    expect(threads[0].parts[0][1].y).toBeLessThan(pins.b.y - 20);
  });

  it("gives threads side by side a lane each, on one column and on three", () => {
    const categories = ["magic", "flora", "fauna", "other", "history"];

    [1, 3].forEach((columnCount) => {
      const mixed = [...categories, "politics", ...categories, "politics"];
      const rails = new Set(getVerticals(build(mixed, columnCount).threads).map(Math.round));
      expect(rails.size).toBe(6);
    });
  });

  it("keeps all fourteen categories between the cards", () => {
    const categories = LORE_CATEGORIES.map(({ value }) => value);

    [2, 3].forEach((columnCount) => {
      const { threads, pins } = build([...categories, ...categories], columnCount);
      const turns = threads.flatMap(({ parts }) => parts.flatMap((part) => (part.length === 4 ? part.slice(1, 3) : [])));

      expect(threads).toHaveLength(14);
      turns.forEach(({ x }) => {
        Object.values(pins).forEach((pin) => expect(Math.abs(pin.x - x)).toBeGreaterThan(PIN_WIDTH / 2 + 3));
      });
    });
  });

  it("stays on the board on a phone, and beside the cards", () => {
    const categories = ["magic", "flora", "fauna", "other", "history", "politics", "culture"];
    const narrow = hang([...categories, ...categories], 1);
    const places = { ...narrow.places, pinWidth: 290 };

    getVerticals(buildThreads(narrow.entries, places)).forEach((x) => {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(places.width);
      expect(Math.abs(x - places.width / 2)).toBeGreaterThan(145);
    });
  });

  it("uses a lane again below the last pin of a thread", () => {
    const { threads } = build(["magic", "magic", "flora", "flora"], 1);
    const [first, second] = getVerticals(threads);

    expect(second).toBe(first);
  });
});
