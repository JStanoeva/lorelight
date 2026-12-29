import { describe, expect, it } from "vitest";
import { formatStoryDate, readStoryDate, toDateTime } from "./storyDate.ts";

const date = (year: unknown, month: unknown, day: unknown, calendar = "gregorian") => ({ calendar, year, month, day });

describe("readStoryDate", () => {
  it("reads every year from 1 to 9999", () => {
    for (const [year, month, day] of [
      [1, 1, 1],
      [79, 8, 24],
      [476, 9, 4],
      [2024, 2, 29],
      [9999, 12, 31],
    ]) {
      expect(readStoryDate(date(year, month, day))).toEqual({ year, month, day });
    }
  });

  it("refuses days that don't exist", () => {
    for (const [year, month, day] of [
      [2023, 2, 29],
      [1900, 2, 29],
      [476, 13, 1],
      [476, 0, 1],
      [476, 9, 31],
      [476, 9, 4.5],
      [0, 1, 1],
      [10000, 1, 1],
      [Number.NaN, 1, 1],
      ["476", 9, 4],
      [476, null, 4],
    ]) {
      expect(readStoryDate(date(year, month, day))).toBeNull();
    }
  });

  it("refuses other calendars and anything that isn't a date", () => {
    expect(readStoryDate(date(476, 9, 4, "of-the-hollow-crown"))).toBeNull();
    for (const value of [null, undefined, "4 September 476", [], 476]) {
      expect(readStoryDate(value)).toBeNull();
    }
  });
});

describe("formatStoryDate", () => {
  it("shows the year as it was written", () => {
    expect(formatStoryDate({ year: 476, month: 9, day: 4 })).toBe("4 September 476");
    expect(formatStoryDate({ year: 79, month: 8, day: 24 })).toBe("24 August 79");
    expect(formatStoryDate({ year: 1, month: 1, day: 1 })).toBe("1 January 1");
    expect(formatStoryDate({ year: 1999, month: 12, day: 31 })).toBe("31 December 1999");
  });
});

describe("toDateTime", () => {
  it("fills the year up to four digits", () => {
    expect(toDateTime({ year: 79, month: 8, day: 24 })).toBe("0079-08-24");
  });
});
