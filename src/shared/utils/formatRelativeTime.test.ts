import { describe, expect, it } from "vitest";
import { formatRelativeTime } from "./formatRelativeTime.ts";

// No "Z" at the end, so the dates are read as local time and give the same answer in every time zone
const NOW = new Date("2026-12-16T09:30:00").getTime();

describe("formatRelativeTime", () => {
  it.each([
    ["2026-12-16T09:29:30", "Just now"],
    ["2026-12-16T09:29:00", "1 minute ago"],
    ["2026-12-16T08:31:00", "59 minutes ago"],
    ["2026-12-16T07:00:00", "2 hours ago"],
    ["2026-12-15T10:00:00", "23 hours ago"],
    ["2026-12-15T09:00:00", "Yesterday"],
    ["2026-12-15T00:00:00", "Yesterday"],
    ["2026-12-14T23:59:00", "2 days ago"],
    ["2026-12-10T12:00:00", "6 days ago"],
    ["2026-12-09T12:00:00", "1 week ago"],
    ["2026-11-17T12:00:00", "4 weeks ago"],
    ["2026-11-16T12:00:00", "1 month ago"],
    ["2026-06-16T12:00:00", "6 months ago"],
    ["2025-12-16T09:00:00", "1 year ago"],
    ["2023-01-01T12:00:00", "3 years ago"],
  ])("reads %s as %s", (date, text) => {
    expect(formatRelativeTime(date, NOW)).toBe(text);
  });

  it("never looks into the future when the device's clock is slow", () => {
    expect(formatRelativeTime("2026-12-16T09:35:00", NOW)).toBe("Just now");
  });

  it("returns an empty text for a value that is not a date", () => {
    expect(formatRelativeTime("not a date", NOW)).toBe("");
  });
});
