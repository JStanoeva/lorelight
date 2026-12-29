const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const formatter = new Intl.RelativeTimeFormat("en-US");

function getMidnight(time: number) {
  return new Date(time).setHours(0, 0, 0, 0);
}

// "2 hours ago", "Yesterday", "3 weeks ago". From a day on it counts calendar days, so Monday
// morning is never "Yesterday" on a Wednesday.
export function formatRelativeTime(date: string, now: number) {
  const time = Date.parse(date);

  if (Number.isNaN(time)) return "";

  const elapsed = now - time;

  if (elapsed < MINUTE) return "Just now";
  if (elapsed < HOUR) return formatter.format(-Math.floor(elapsed / MINUTE), "minute");
  if (elapsed < DAY) return formatter.format(-Math.floor(elapsed / HOUR), "hour");

  // Rounded, because a day is 23 or 25 hours long when the clocks change
  const days = Math.round((getMidnight(now) - getMidnight(time)) / DAY);

  if (days <= 1) return "Yesterday";
  if (days < 7) return formatter.format(-days, "day");
  if (days < 30) return formatter.format(-Math.floor(days / 7), "week");
  if (days < 365) return formatter.format(-Math.floor(days / 30), "month");
  return formatter.format(-Math.floor(days / 365), "year");
}
