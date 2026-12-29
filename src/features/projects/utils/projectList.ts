import type { ProjectSummary } from "../services/projectService.ts";
import { DEFAULT_PROJECT_SORT, PROJECT_SORTS } from "../constants/projectSorts.ts";
import type { ProjectSort } from "../constants/projectSorts.ts";
import { getFormatLabel, getGenreLabel } from "./projectLabels.ts";

export interface ProjectListFilters {
  query: string;
  sort: ProjectSort;
}

// "2" before "10", and Á next to A
const titleCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export function getProjectListFilters(searchParams: URLSearchParams): ProjectListFilters {
  const sort = searchParams.get("sort");

  return {
    // Not trimmed: the search field shows it, and a space has to survive between two words
    query: searchParams.get("q") ?? "",
    sort: PROJECT_SORTS.find(({ value }) => value === sort)?.value ?? DEFAULT_PROJECT_SORT,
  };
}

// An empty search and the usual order are left out, so the whole list is just /projects
export function toProjectListParams({ query, sort }: ProjectListFilters) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (sort !== DEFAULT_PROJECT_SORT) params.set("sort", sort);
  return params;
}

function toSearchable(text: string) {
  return text.normalize("NFC").toLowerCase();
}

type SearchableProject = Pick<ProjectSummary, "title" | "description" | "format" | "genre">;

export function searchProjects<Project extends SearchableProject>(projects: Project[], query: string) {
  const term = toSearchable(query.trim());

  return projects.filter(({ title, description, format, genre }) =>
    [title, description, getFormatLabel(format), getGenreLabel(genre)].some(
      (text) => text && toSearchable(text).includes(term),
    ),
  );
}

type SortableProject = Pick<ProjectSummary, "title" | "last_edited_at">;

export function sortProjects<Project extends SortableProject>(projects: Project[], sort: ProjectSort) {
  if (sort === "title") {
    return projects.toSorted((a, b) => titleCollator.compare(a.title, b.title));
  }

  const direction = sort === "oldest" ? 1 : -1;
  return projects.toSorted((a, b) => direction * (Date.parse(a.last_edited_at) - Date.parse(b.last_edited_at)));
}

// Writing in an entry counts as editing its project
export function getLastEditedAt(projectDate: string, newestEntryDate: string | undefined) {
  return newestEntryDate && Date.parse(newestEntryDate) > Date.parse(projectDate) ? newestEntryDate : projectDate;
}
