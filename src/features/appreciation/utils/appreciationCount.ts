export type AppreciationChange = 1 | -1;

// Never below 0: the count may already be stale (e.g. a removal made in another tab)
export function changeAppreciationCount<Entry extends { appreciation_count?: number }>(
  entry: Entry,
  change: AppreciationChange,
) {
  return { ...entry, appreciation_count: Math.max(0, (entry.appreciation_count ?? 0) + change) };
}

export function formatAppreciationCount(count: number) {
  if (count === 0) return "No appreciations yet";
  if (count === 1) return "1 appreciation";
  return `${count.toLocaleString("en-US")} appreciations`;
}

// For the button. No "0": an entry nobody has appreciated yet shouldn't look like a failure.
export function formatShortCount(count: number) {
  return count > 0 ? count.toLocaleString("en-US") : "";
}
