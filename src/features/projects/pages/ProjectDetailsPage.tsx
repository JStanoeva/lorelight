import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import Loader from "../../../shared/components/Loader.tsx";
import NotFoundState from "../../../shared/components/NotFoundState.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import DeleteProjectDialog from "../components/DeleteProjectDialog.tsx";
import ProjectHeader from "../components/ProjectHeader.tsx";
import ProjectLoreSection from "../components/ProjectLoreSection.tsx";
import type { WorkspaceContext } from "../components/ProjectWorkspaceLayout.tsx";

// ProjectWorkspaceLayout loads the project and shows the sidebar beside this page
export default function ProjectDetailsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { projectState, retryFocus } = useOutletContext<WorkspaceContext>();
  const { project, entries, folders, isLoading, error } = projectState;
  const { headingRef, retry } = retryFocus;
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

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
      <ProjectHeader
        headingRef={headingRef}
        project={project}
        entryCount={entries.length}
        isOwner={isOwner}
        onDelete={() => setIsDeleteOpen(true)}
      />
      <ProjectLoreSection projectId={project.id} entries={entries} folders={folders} isOwner={isOwner} />

      {/* isOwner too, so it disappears if the user logs out (e.g. in another tab) */}
      {isOwner && isDeleteOpen && (
        <DeleteProjectDialog
          project={project}
          entryCount={entries.length}
          onCancel={() => setIsDeleteOpen(false)}
          onDeleted={() => navigate("/projects")}
        />
      )}
    </>
  );
}
