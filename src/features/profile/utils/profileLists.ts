import type { DateField } from "../constants/profileTabs.ts";

type DateText = string | null | undefined;

// Each list has its own date column (see dateField in PROFILE_TABS), so all of them are optional
interface DatedItem extends Partial<Record<DateField, DateText>> {
  id: string;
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

// "Currently worldbuilding": the most recently updated PUBLIC project, so the owner sees the same
// one as everybody else
export function getSpotlightProject<Project extends DatedItem & { is_public: boolean }>(
  projects: Project[],
): Project | null {
  const publicProjects = projects.filter((project) => project.is_public === true);
  return sortByNewest(publicProjects, "updated_at")[0] ?? null;
}
