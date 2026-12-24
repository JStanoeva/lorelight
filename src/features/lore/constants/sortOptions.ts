export type LoreSort = "newest" | "oldest";

interface SortOption {
  value: LoreSort;
  label: string;
}

export const SORT_OPTIONS: SortOption[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
];

export const DEFAULT_SORT: LoreSort = "newest";
