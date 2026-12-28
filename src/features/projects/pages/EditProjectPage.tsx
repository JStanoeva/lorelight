import { useRef } from "react";
import { useNavigate, useParams } from "react-router";
import OwnerGuard from "../../auth/guards/OwnerGuard.tsx";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import Loader from "../../../shared/components/Loader.tsx";
import NotFoundState from "../../../shared/components/NotFoundState.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import WriterText from "../../../shared/components/WriterText.tsx";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import ProjectForm from "../components/ProjectForm.tsx";
import { useProject } from "../hooks/useProject.ts";
import { projectService } from "../services/projectService.ts";
import { toProjectFormValues } from "../utils/projectValidation.ts";
import type { ProjectPayload } from "../utils/projectValidation.ts";

export default function EditProjectPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { project, isLoading, error, refetch } = useProject(projectId);
  const headingRef = useRef<HTMLHeadingElement>(null);

  async function handleSave(id: string, payload: ProjectPayload) {
    const updated = await projectService.updateProject(id, payload);

    // No row was updated: the project was deleted meanwhile (e.g. in another tab)
    if (!updated) {
      return "This project no longer exists. It may have been deleted.";
    }

    navigate(`/projects/${id}`);
  }

  // Try again disappears when pressed, so focus moves to the heading, which stays
  function handleRetry() {
    refetch();
    headingRef.current?.focus();
  }

  if (!isLoading && !error && !project) {
    return (
      <section className="page">
        <NotFoundState title="Project not found" text="This project doesn't exist, or it's private." />
      </section>
    );
  }

  let content;

  if (isLoading) {
    content = <Loader label="Loading the project…" />;
  } else if (error) {
    content = <ErrorMessage message={getErrorMessage(error)} onRetry={handleRetry} />;
  } else if (project) {
    content = (
      <OwnerGuard ownerId={project.owner_id} redirectTo={`/projects/${project.id}`}>
        <p className="mb-8 text-parchment-300 wrap-anywhere">
          Editing{" "}
          <span className="font-semibold text-parchment-100">
            <WriterText text={project.title} />
          </span>
        </p>
        <ProjectForm
          key={project.id}
          initialValues={toProjectFormValues(project)}
          submitLabel="Save changes"
          pendingLabel="Saving…"
          cancelTo={`/projects/${project.id}`}
          onSubmit={(payload) => handleSave(project.id, payload)}
        />
      </OwnerGuard>
    );
  }

  return (
    <section className="page">
      <PageTitle title="Edit Project" />
      <div className="mx-auto max-w-2xl">
        {/* tabIndex -1: it can take focus from code (after Try again), but isn't a Tab stop */}
        <h1 ref={headingRef} tabIndex={-1} className="page-title">
          Edit Project
        </h1>
        <div className="mt-2">{content}</div>
      </div>
    </section>
  );
}
