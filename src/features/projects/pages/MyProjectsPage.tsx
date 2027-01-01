import { useRef, useState } from "react";
import type { MouseEvent } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import ButtonLabel from "../../../shared/components/ButtonLabel.tsx";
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
import { projectService } from "../services/projectService.ts";
import { getProjectListFilters, searchProjects, sortProjects, toProjectListParams } from "../utils/projectList.ts";
import type { ProjectListFilters } from "../utils/projectList.ts";
import { NEW_PROJECT_VALUES, toProjectPayload } from "../utils/projectValidation.ts";
import "../styles/my-projects.css";

type ProjectsView = "grid" | "list";

const VIEWS: { value: ProjectsView; label: string; icon: ProjectsView }[] = [
  { value: "grid", label: "Grid view", icon: "grid" },
  { value: "list", label: "List view", icon: "list" },
];

export default function MyProjectsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { projects, isLoading, error, refetch } = useProjects(user?.id);
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useViewChoice<ProjectsView>("projects-view", ["grid", "list"]);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  const filters = getProjectListFilters(searchParams);
  const shownProjects = sortProjects(searchProjects(projects, filters.query), filters.sort);

  // The project exists from now on, private and called "New Project", and opens ready to write
  async function handleNewProject(event: MouseEvent<HTMLButtonElement>) {
    // AuthGuard only shows this page to a logged-in user, but the type can't know that
    if (!user || isCreating) {
      return;
    }

    const button = event.currentTarget;
    setIsCreating(true);
    setCreateError("");

    try {
      const project = await projectService.createProject(
        { ...toProjectPayload(NEW_PROJECT_VALUES), is_public: false },
        user.id,
      );
      // The writer may have followed a link in the meantime
      if (button.isConnected) {
        navigate(`/projects/${project.id}/edit`);
      }
    } catch (error) {
      setCreateError(getErrorMessage(error));
      setIsCreating(false);
    }
  }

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

  let status = "";
  if (isCreating) {
    status = "Creating your project…";
  } else if (!isLoading && !error) {
    status = `${shownProjects.length} ${shownProjects.length === 1 ? "project" : "projects"}`;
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
        {/* aria-disabled, not disabled: a disabled button would drop keyboard focus to the page */}
        <button
          type="button"
          className="btn btn-primary"
          aria-disabled={isCreating || undefined}
          // Links that say "Create a project" lead here
          autoFocus={state?.shouldFocusNew === true}
          onClick={handleNewProject}
        >
          <Icon name="plus" size={18} />
          <ButtonLabel isPending={isCreating} label="New project" pendingLabel="Creating…" />
        </button>
      </div>

      {createError && (
        <div className="mb-6">
          <ErrorMessage message={createError} />
        </div>
      )}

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
        {status}
      </p>
      {content}
    </div>
  );
}
