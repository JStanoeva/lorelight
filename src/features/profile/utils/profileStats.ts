import { RECENT_COUNT } from "../constants/profileTabs.ts";
import type { DateField } from "../constants/profileTabs.ts";

type DateText = string | null | undefined;

// Each list has its own date column (see dateField in PROFILE_TABS), so all of them are optional
interface DatedItem extends Partial<Record<DateField, DateText>> {
  id: string;
}

interface StatLists {
  projects: unknown[];
  lore: { id: string; appreciation_count?: number }[];
  constellation: unknown[];
}

// An unreadable or missing date counts as the oldest.
function toTime(value: DateText) {
  const time = Date.parse(value ?? "");
  return Number.isNaN(time) ? 0 : time;
}

// Ids compared as text, the order Postgres gives uuids.
function compareIds(a: string, b: string) {
  if (a === b) {
    return 0;
  }

  return a < b ? -1 : 1;
}

// Items with the same date are ordered by id, so they never swap places between loads (like the
// services' .order("id"))
export function sortByNewest<Item extends DatedItem>(items: Item[], dateField: DateField) {
  return [...items].sort((a, b) => toTime(b[dateField]) - toTime(a[dateField]) || compareIds(a.id, b.id));
}

export function getRecent<Item extends DatedItem>(items: Item[], dateField: DateField, count = RECENT_COUNT) {
  return sortByNewest(items, dateField).slice(0, count);
}

// appreciationsReceived sums over the lore the viewer can see, so the owner also counts the
// appreciations kept on lore that turned private
export function getProfileStats({ projects, lore, constellation }: StatLists) {
  return {
    projects: projects.length,
    lore: lore.length,
    appreciationsReceived: lore.reduce((sum, entry) => sum + (entry.appreciation_count ?? 0), 0),
    saves: constellation.length,
  };
}

// "Currently worldbuilding": the most recently updated PUBLIC project, also for the owner
export function getSpotlightProject<Project extends DatedItem & { is_public: boolean }>(
  projects: Project[],
): Project | null {
  const publicProjects = projects.filter((project) => project.is_public === true);
  return sortByNewest(publicProjects, "updated_at")[0] ?? null;
}
