import { isObject } from "./readJson.ts";

export interface StoryDate {
  year: number;
  month: number;
  day: number;
}

// "gregory" and UTC are said out loud: a Thai browser would count the years differently, and
// another time zone would show the day before
const formatter = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", calendar: "gregory", timeZone: "UTC" });

function toDate({ year, month, day }: StoryDate) {
  const date = new Date(0);
  // Not Date.UTC(): it reads the year 79 as 1979
  date.setUTCFullYear(year, month - 1, day);
  return date;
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
    year <= 9999 &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;

  return isRealDay ? { year, month, day } : null;
}

export function formatStoryDate(date: StoryDate) {
  return formatter.format(toDate(date));
}

// For <time dateTime>, e.g. "0079-08-24"
export function toDateTime(date: StoryDate) {
  return toDate(date).toISOString().slice(0, 10);
}
