export type ProjectSort = "edited" | "title" | "oldest";

interface ProjectSortOption {
  value: ProjectSort;
  label: string;
}

export const DEFAULT_PROJECT_SORT: ProjectSort = "edited";

export const PROJECT_SORTS: ProjectSortOption[] = [
  { value: "edited", label: "Last edited" },
  { value: "title", label: "Title A–Z" },
  { value: "oldest", label: "Oldest edit" },
];
