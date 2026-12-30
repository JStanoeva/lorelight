import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  formatStoryDate,
  getDecade,
  getMonthGrid,
  MONTH_NAMES,
  parseStoryDate,
  readStoryDate,
  toDateTime,
  WEEKDAY_NAMES,
} from "./storyDate.ts";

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

describe("parseStoryDate", () => {
  it("reads the words a date writes itself, and numbers", () => {
    for (const day of [
      { year: 476, month: 9, day: 4 },
      { year: 1, month: 1, day: 1 },
      { year: 2024, month: 2, day: 29 },
      { year: 9999, month: 12, day: 31 },
    ]) {
      expect(parseStoryDate(formatStoryDate(day))).toEqual(day);
      expect(parseStoryDate(toDateTime(day))).toEqual(day);
    }
    expect(parseStoryDate(" 04 september 476 ")).toEqual({ year: 476, month: 9, day: 4 });
  });

  it("reads nothing else", () => {
    for (const text of ["", "476", "early autumn", "30 February 476", "2023-02-29", "4 Smarch 476", "the 4 September 476", "4/9/476"]) {
      expect(parseStoryDate(text)).toBeNull();
    }
  });
});

describe("names of the calendar", () => {
  it("begin with January and with Monday", () => {
    expect(MONTH_NAMES).toHaveLength(12);
    expect([MONTH_NAMES[0], MONTH_NAMES[11]]).toEqual(["January", "December"]);
    expect([WEEKDAY_NAMES[0], WEEKDAY_NAMES[6]]).toEqual(["Monday", "Sunday"]);
  });
});

describe("addDays", () => {
  it("goes on into the next month and year", () => {
    expect(addDays({ year: 476, month: 12, day: 31 }, 1)).toEqual({ year: 477, month: 1, day: 1 });
    expect(addDays({ year: 2024, month: 3, day: 1 }, -1)).toEqual({ year: 2024, month: 2, day: 29 });
    expect(addDays({ year: 99, month: 12, day: 28 }, 7)).toEqual({ year: 100, month: 1, day: 4 });
  });

  it("stops at both ends", () => {
    const first = { year: 1, month: 1, day: 3 };
    const last = { year: 9999, month: 12, day: 31 };
    expect(addDays(first, -7)).toBe(first);
    expect(addDays(last, 1)).toBe(last);
  });
});

describe("addMonths", () => {
  it("keeps the day, or takes the last one there is", () => {
    expect(addMonths({ year: 476, month: 9, day: 4 }, 1)).toEqual({ year: 476, month: 10, day: 4 });
    expect(addMonths({ year: 2023, month: 1, day: 31 }, 1)).toEqual({ year: 2023, month: 2, day: 28 });
    expect(addMonths({ year: 2024, month: 2, day: 29 }, 12)).toEqual({ year: 2025, month: 2, day: 28 });
    expect(addMonths({ year: 2024, month: 2, day: 29 }, -120)).toEqual({ year: 2014, month: 2, day: 28 });
    expect(addMonths({ year: 477, month: 1, day: 4 }, -1)).toEqual({ year: 476, month: 12, day: 4 });
  });

  it("stops at both ends", () => {
    expect(addMonths({ year: 5, month: 6, day: 30 }, -120)).toEqual({ year: 1, month: 1, day: 30 });
    expect(addMonths({ year: 9995, month: 6, day: 30 }, 1200)).toEqual({ year: 9999, month: 12, day: 30 });
  });
});

describe("getMonthGrid", () => {
  const getDays = (year: number, month: number) => getMonthGrid({ year, month, day: 1 });

  it("puts each day under its weekday", () => {
    // 1 September 2025 was a Monday, 1 February 2026 a Sunday
    expect(getDays(2025, 9)[0][0]).toEqual({ year: 2025, month: 9, day: 1 });
    expect(getDays(2026, 2)[0]).toEqual([null, null, null, null, null, null, { year: 2026, month: 2, day: 1 }]);
    // The Gregorian calendar, counted back
    expect(getDays(1, 1)[0][0]).toEqual({ year: 1, month: 1, day: 1 });
  });

  it("has every day once, in six weeks", () => {
    for (const [year, month, count] of [[2024, 2, 29], [1900, 2, 28], [476, 9, 30], [9999, 12, 31], [2026, 8, 31]]) {
      const grid = getDays(year, month);
      expect(grid).toHaveLength(6);
      expect(grid.flat().flatMap((day) => day?.day ?? [])).toEqual(Array.from({ length: count }, (_, index) => index + 1));
    }
  });
});

describe("getDecade", () => {
  it("has the ten years around a year, and no year 0", () => {
    expect(getDecade(476)).toEqual([470, 471, 472, 473, 474, 475, 476, 477, 478, 479]);
    expect(getDecade(9999).at(-1)).toBe(9999);
    expect(getDecade(7)).toEqual([null, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});
