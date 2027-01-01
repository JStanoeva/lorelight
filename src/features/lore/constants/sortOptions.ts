export type LoreSort = "newest" | "oldest" | "title";

interface SortOption {
  value: LoreSort;
  label: string;
}

export const SORT_OPTIONS: SortOption[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "title", label: "Title A–Z" },
];

export const DEFAULT_SORT: LoreSort = "newest";
