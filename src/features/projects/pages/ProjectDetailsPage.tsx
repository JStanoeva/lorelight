import { useOutletContext } from "react-router";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import Loader from "../../../shared/components/Loader.tsx";
import NotFoundState from "../../../shared/components/NotFoundState.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import ProjectHeader from "../components/ProjectHeader.tsx";
import ProjectLoreSection from "../components/ProjectLoreSection.tsx";
import type { WorkspaceContext } from "../components/ProjectWorkspaceLayout.tsx";

// ProjectWorkspaceLayout loads the project and shows the sidebar beside this page
export default function ProjectDetailsPage() {
  const { user } = useAuth();
  const { projectState, order, onOrderChange, retryFocus, dragging } = useOutletContext<WorkspaceContext>();
  const { project, entries, isLoading, error } = projectState;
  const { headingRef, retry } = retryFocus;

  if (isLoading) {
    return <Loader label="Loading the project…" />;
  }

  // No title to show, so the h1 is visually hidden; focus lands on it after a failed Try again
  if (error) {
    return (
      <>
        <PageTitle title="Project" />
        <h1 ref={headingRef} tabIndex={-1} className="sr-only">
          Project
        </h1>
        <ErrorMessage message={getErrorMessage(error)} onRetry={retry} />
      </>
    );
  }

  // Invalid id, a deleted project, or someone else's private project; tabIndex -1 is for Try again
  if (!project) {
    return (
      <div ref={headingRef} tabIndex={-1}>
        <NotFoundState title="Project not found" text="This project doesn't exist, or it's private." />
      </div>
    );
  }

  const isOwner = user?.id === project.owner_id;

  return (
    <>
      <PageTitle title={project.title} />
      <ProjectHeader headingRef={headingRef} project={project} isOwner={isOwner} />
      <ProjectLoreSection
        projectId={project.id}
        entries={entries}
        order={order}
        isOwner={isOwner}
        dragging={dragging}
        onOrderChange={onOrderChange}
      />
    </>
  );
}
