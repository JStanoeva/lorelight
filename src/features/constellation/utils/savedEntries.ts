import { compareNames } from "../../../shared/utils/compareNames.ts";
import { matchesSearch } from "../../../shared/utils/matchesSearch.ts";
import type { CatalogFilters } from "../../lore/utils/catalogFilters.ts";
import { getCategory } from "../../lore/utils/getCategory.ts";
import type { SavedEntry } from "../services/constellationService.ts";

type SearchedEntry = Pick<SavedEntry, "title" | "excerpt" | "tags" | "category"> & {
  project: { title: string };
  author: { display_name: string } | null;
};

// `entries`: the last saved one first, as they're loaded
export function findSavedEntries<Entry extends SearchedEntry>(entries: Entry[], { q, category, sort }: CatalogFilters) {
  const found = entries.filter(
    (entry) =>
      (!category || getCategory(entry.category).value === category) &&
      matchesSearch([entry.title, entry.excerpt, entry.project.title, entry.author?.display_name, ...entry.tags], q),
  );

  if (sort === "title") {
    return found.toSorted((a, b) => compareNames(a.title, b.title));
  }
  return sort === "oldest" ? found.toReversed() : found;
}

export function getSavedCountText(count: number) {
  return count === 1 ? "1 saved entry" : `${count} saved entries`;
}
