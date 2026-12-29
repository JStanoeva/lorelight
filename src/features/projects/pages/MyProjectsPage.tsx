import { useRef } from "react";
import { Link, useSearchParams } from "react-router";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import EmptyState from "../../../shared/components/EmptyState.tsx";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import ListToolbar from "../../../shared/components/ListToolbar.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import ToolbarSelect from "../../../shared/components/ToolbarSelect.tsx";
import ViewSwitch from "../../../shared/components/ViewSwitch.tsx";
import { useViewChoice } from "../../../shared/hooks/useViewChoice.ts";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import ProjectCard from "../components/ProjectCard.tsx";
import ProjectsLoading from "../components/ProjectsLoading.tsx";
import { PROJECT_SORTS } from "../constants/projectSorts.ts";
import { useProjects } from "../hooks/useProjects.ts";
import { getProjectListFilters, searchProjects, sortProjects, toProjectListParams } from "../utils/projectList.ts";
import type { ProjectListFilters } from "../utils/projectList.ts";
import "../styles/my-projects.css";

type ProjectsView = "grid" | "list";

const VIEWS: { value: ProjectsView; label: string; icon: ProjectsView }[] = [
  { value: "grid", label: "Grid view", icon: "grid" },
  { value: "list", label: "List view", icon: "list" },
];

export default function MyProjectsPage() {
  const { user } = useAuth();
  const { projects, isLoading, error, refetch } = useProjects(user?.id);
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useViewChoice<ProjectsView>("projects-view", ["grid", "list"]);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const filters = getProjectListFilters(searchParams);
  const shownProjects = sortProjects(searchProjects(projects, filters.query), filters.sort);

  // The address remembers the search and the order. `replace`, or Back would undo a search letter
  // by letter instead of leaving the page.
  function changeFilters(changes: Partial<ProjectListFilters>) {
    setSearchParams(toProjectListParams({ ...filters, ...changes }), { replace: true });
  }

  // Both buttons disappear when pressed, so the focus moves to something that stays
  function handleClearFilters() {
    changeFilters({ query: "" });
    searchRef.current?.focus();
  }

  function handleRetry() {
    refetch();
    headingRef.current?.focus();
  }

  let content;

  if (isLoading) {
    content = <ProjectsLoading />;
  } else if (error) {
    content = <ErrorMessage message={getErrorMessage(error)} onRetry={handleRetry} />;
  } else if (projects.length === 0) {
    content = <EmptyState title="Your first project" text="Choose New project to give your lore a home." />;
  } else if (shownProjects.length === 0) {
    content = (
      <EmptyState title="No matches" text="Try another search or clear your filters.">
        <button type="button" onClick={handleClearFilters} className="btn btn-ghost">
          Clear filters
        </button>
      </EmptyState>
    );
  } else {
    content = (
      <ul className={view === "grid" ? "project-grid" : undefined}>
        {shownProjects.map((project) => (
          <li key={project.id}>
            <ProjectCard project={project} layout={view === "grid" ? "card" : "row"} showVisibility />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="archive-page">
      <PageTitle title="My projects" />

      <div className="page-head">
        {/* tabIndex -1: it can take focus from code (after Try again), but isn't a Tab stop */}
        <h1 ref={headingRef} tabIndex={-1}>
          My projects
        </h1>
        <Link to="/projects/create" className="btn btn-primary">
          <Icon name="plus" size={18} />
          New project
        </Link>
      </div>

      <ListToolbar
        searchLabel="Search projects"
        query={filters.query}
        searchRef={searchRef}
        onQueryChange={(query) => changeFilters({ query })}
      >
        <ToolbarSelect
          label="Sort by"
          icon="sort"
          value={filters.sort}
          options={PROJECT_SORTS}
          onChange={(sort) => changeFilters({ sort })}
        />
        <ViewSwitch value={view} options={VIEWS} onChange={setView} />
      </ListToolbar>

      {/* Stays mounted (empty while loading), so screen readers hear every new count */}
      <p role="status" className="sr-only">
        {!isLoading && !error && `${shownProjects.length} ${shownProjects.length === 1 ? "project" : "projects"}`}
      </p>
      {content}
    </div>
  );
}
