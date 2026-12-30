import { isObject } from "./readJson.ts";
import type { JsonObject } from "./readJson.ts";

export interface StoryDate {
  year: number;
  month: number;
  day: number;
}

export const YEAR_MAX = 9999;

// "gregory" and UTC are said out loud: a Thai browser would count the years differently, and
// another time zone would show the day before
const IN_WORDS = { calendar: "gregory", timeZone: "UTC" } as const;
const formatter = new Intl.DateTimeFormat("en-GB", { ...IN_WORDS, dateStyle: "long" });
const dayFormatter = new Intl.DateTimeFormat("en-GB", { ...IN_WORDS, dateStyle: "full" });
const monthFormatter = new Intl.DateTimeFormat("en-GB", { ...IN_WORDS, month: "long" });
const weekdayFormatter = new Intl.DateTimeFormat("en-GB", { ...IN_WORDS, weekday: "long" });

function toDate({ year, month, day }: StoryDate) {
  const date = new Date(0);
  // Not Date.UTC(): it reads the year 79 as 1979
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

function fromDate(date: Date): StoryDate {
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

// Null for another calendar, and for a day that doesn't exist, like 30 February
export function readStoryDate(value: unknown): StoryDate | null {
  if (!isObject(value) || value.calendar !== "gregorian") {
    return null;
  }

  const { year, month, day } = value;
  if (typeof year !== "number" || typeof month !== "number" || typeof day !== "number") {
    return null;
  }

  const date = toDate({ year, month, day });
  const isRealDay =
    year >= 1 &&
    year <= YEAR_MAX &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;

  return isRealDay ? { year, month, day } : null;
}

// `calendar` leaves room for calendars that writers make themselves
export function toStoredDate({ year, month, day }: StoryDate): JsonObject {
  return { calendar: "gregorian", year, month, day };
}

export function formatStoryDate(date: StoryDate) {
  return formatter.format(toDate(date));
}

// With its weekday, for screen readers
export function formatFullDate(date: StoryDate) {
  return dayFormatter.format(toDate(date));
}

export const MONTH_NAMES = Array.from({ length: 12 }, (_, index) =>
  monthFormatter.format(toDate({ year: 2024, month: index + 1, day: 1 })),
);
// 1 January 2024 was a Monday
export const WEEKDAY_NAMES = Array.from({ length: 7 }, (_, index) =>
  weekdayFormatter.format(toDate({ year: 2024, month: 1, day: index + 1 })),
);

// From words like "4 September 476", as a date writes them itself, or "0476-09-04"
export function parseStoryDate(text: string) {
  const words = /^(\d{1,2}) (\p{L}+) (\d{1,4})$/u.exec(text.trim());
  const numbers = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text.trim());
  const month = words ? MONTH_NAMES.findIndex((name) => name.toLowerCase() === words[2].toLowerCase()) + 1 : 0;
  const [year, monthNumber, day] = words ? [words[3], month, words[1]] : (numbers?.slice(1) ?? []);
  return readStoryDate({ calendar: "gregorian", year: Number(year), month: Number(monthNumber), day: Number(day) });
}

// The day it is for whoever sits at this computer
export function getToday(): StoryDate {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

// The sums of the calendar. They end at 1 January 1 and at 31 December 9999.

function getDaysInMonth(year: number, month: number) {
  return toDate({ year, month: month + 1, day: 0 }).getUTCDate();
}

export function addDays(date: StoryDate, days: number): StoryDate {
  const added = fromDate(toDate({ ...date, day: date.day + days }));
  return added.year < 1 || added.year > YEAR_MAX ? date : added;
}

// The same day, or the last one of a shorter month
export function addMonths({ year, month, day }: StoryDate, months: number): StoryDate {
  const count = year * 12 + month - 1 + months;
  const kept = Math.min(Math.max(count, 12), YEAR_MAX * 12 + 11);
  const newYear = Math.floor(kept / 12);
  const newMonth = (kept % 12) + 1;
  return { year: newYear, month: newMonth, day: Math.min(day, getDaysInMonth(newYear, newMonth)) };
}

// Week by week from Monday, always six of them, so the calendar keeps its height. null: a day of
// another month.
export function getMonthGrid({ year, month }: StoryDate): (StoryDate | null)[][] {
  const daysBefore = (toDate({ year, month, day: 1 }).getUTCDay() + 6) % 7;
  const daysInMonth = getDaysInMonth(year, month);

  return Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const day = week * 7 + weekday - daysBefore + 1;
      return day >= 1 && day <= daysInMonth ? { year, month, day } : null;
    }),
  );
}

// The ten years around this one, from 470 to 479. null: there's no year 0.
export function getDecade(year: number) {
  const first = Math.floor(year / 10) * 10;
  return Array.from({ length: 10 }, (_, index) => first + index || null);
}

// For <time dateTime>, e.g. "0079-08-24"
export function toDateTime(date: StoryDate) {
  return toDate(date).toISOString().slice(0, 10);
}
