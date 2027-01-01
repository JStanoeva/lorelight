import { ALL_CATEGORIES, LORE_CATEGORIES } from "../constants/categories.ts";
import { DEFAULT_SORT, SORT_OPTIONS } from "../constants/sortOptions.ts";
import type { LoreSort } from "../constants/sortOptions.ts";

// "" means: no search, all categories.
export interface CatalogFilters {
  q: string;
  category: string;
  sort: LoreSort;
}

// An unknown category (e.g. from an old or edited link) means "all": "".
export function getCategoryFilter(searchParams: URLSearchParams) {
  const category = (searchParams.get("category") ?? "").toLowerCase();
  return ALL_CATEGORIES.some((item) => item.value === category) ? category : "";
}

// An old link can still ask for a category that writers can't choose any more
export function getCategoryOptions(chosen: string) {
  const categories = ALL_CATEGORIES.filter((item) => LORE_CATEGORIES.includes(item) || item.value === chosen);
  return [{ value: "", label: "All categories" }, ...categories.map(({ value, label }) => ({ value, label }))];
}

export function getCatalogFilters(searchParams: URLSearchParams): CatalogFilters {
  const sort = (searchParams.get("sort") ?? "").toLowerCase();

  return {
    // Not trimmed: the search field shows it, and a space has to survive between two words
    q: searchParams.get("q") ?? "",
    category: getCategoryFilter(searchParams),
    sort: SORT_OPTIONS.find((option) => option.value === sort)?.value ?? DEFAULT_SORT,
  };
}

// Empty values and the default sort are left out, so the unfiltered catalog is just /lore.
export function toCatalogSearchParams({ q, category, sort }: CatalogFilters) {
  const params = new URLSearchParams();

  if (q) {
    params.set("q", q);
  }

  if (category) {
    params.set("category", category);
  }

  if (sort !== DEFAULT_SORT) {
    params.set("sort", sort);
  }

  return params;
}

// Search and category narrow the results; the sort order only changes their order.
export function hasActiveFilters({ q, category }: { q: string; category: string; sort?: LoreSort }) {
  return Boolean(q.trim() || category);
}
