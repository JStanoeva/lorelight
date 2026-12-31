import { useEffect, useRef } from "react";
import { useOutletContext } from "react-router";
import AuthGuard from "../../auth/guards/AuthGuard.tsx";
import OwnerGuard from "../../auth/guards/OwnerGuard.tsx";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import Loader from "../../../shared/components/Loader.tsx";
import NotFoundState from "../../../shared/components/NotFoundState.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import { useHasDraft } from "../../../shared/hooks/useHasDraft.ts";
import { getDraftKey } from "../../../shared/utils/editDraft.ts";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import ProjectEditor from "../components/ProjectEditor.tsx";
import ProjectHeader from "../components/ProjectHeader.tsx";
import ProjectLoreSection from "../components/ProjectLoreSection.tsx";
import type { WorkspaceContext } from "../components/ProjectWorkspaceLayout.tsx";
import type { SavedProject } from "../services/projectService.ts";

// ProjectWorkspaceLayout loads the project and shows the sidebar beside this page. Its two routes
// show the same page, so everything around the title stays in place when the owner starts to edit.
export default function ProjectDetailsPage({ isEditing = false }: { isEditing?: boolean }) {
  const { user } = useAuth();
  const { projectState, order, onOrderChange, retryFocus, dragging, editing } = useOutletContext<WorkspaceContext>();
  const { project, entries, isLoading, error } = projectState;
  const { headingRef, retry } = retryFocus;
  const editLinkRef = useRef<HTMLAnchorElement>(null);
  const wasEditing = useRef(isEditing);
  const isOwner = user !== null && user.id === project?.owner_id;
  const isUnsaved = useHasDraft(isOwner && project && !isEditing ? getDraftKey(user.id, "projects", project.id) : null);

  // The button that ended the editing is gone, so the focus returns to the one that started it
  useEffect(() => {
    if (wasEditing.current && !isEditing && document.activeElement === document.body) {
      editLinkRef.current?.focus({ preventScroll: true });
    }
    wasEditing.current = isEditing;
  }, [isEditing]);

  // Before anything else: a guest may see "not found" here only because they aren't logged in
  if (isEditing && !user) {
    return <AuthGuard />;
  }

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

  function handleSaved(saved: SavedProject) {
    projectState.updateData((data) => ({ ...data, project: data.project && { ...data.project, ...saved } }));
  }

  return (
    <>
      <PageTitle title={isEditing ? `Editing ${project.title}` : project.title} />
      {isEditing ? (
        <OwnerGuard ownerId={project.owner_id} redirectTo={`/projects/${project.id}`}>
          <ProjectEditor key={project.id} project={project} onSaved={handleSaved} />
        </OwnerGuard>
      ) : (
        <ProjectHeader
          headingRef={headingRef}
          editLinkRef={editLinkRef}
          project={project}
          isOwner={isOwner}
          isUnsaved={isUnsaved}
        />
      )}
      <ProjectLoreSection
        entries={entries}
        order={order}
        isOwner={isOwner}
        dragging={dragging}
        editing={editing}
        onOrderChange={onOrderChange}
      />
    </>
  );
}
