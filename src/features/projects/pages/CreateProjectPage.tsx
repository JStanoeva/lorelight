import { useNavigate } from "react-router";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import ProjectForm from "../components/ProjectForm.tsx";
import { projectService } from "../services/projectService.ts";
import { EMPTY_PROJECT_VALUES } from "../utils/projectValidation.ts";
import type { ProjectPayload } from "../utils/projectValidation.ts";

export default function CreateProjectPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  async function handleCreate(payload: ProjectPayload) {
    // AuthGuard only shows this page to a logged-in user, but the type can't know that
    if (!user) {
      return "Log in to create a project.";
    }

    const project = await projectService.createProject(payload, user.id);
    navigate(`/projects/${project.id}`);
  }

  return (
    <section className="page">
      <PageTitle title="Create Project" />
      <div className="mx-auto max-w-2xl">
        <h1 className="page-title">Create Project</h1>
        <p className="mt-2 text-parchment-300">
          A project holds the lore of one world. It starts private: only you can see it until you make it
          public.
        </p>

        <div className="mt-8">
          <ProjectForm
            initialValues={EMPTY_PROJECT_VALUES}
            submitLabel="Create project"
            pendingLabel="Creating project…"
            cancelTo="/projects"
            onSubmit={handleCreate}
          />
        </div>
      </div>
    </section>
  );
}
