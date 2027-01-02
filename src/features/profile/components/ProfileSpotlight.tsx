import { Link } from "react-router";
import Icon from "../../../shared/components/Icon.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import ProjectCover from "../../projects/components/ProjectCover.tsx";
import type { ProjectSummary } from "../../projects/services/projectService.ts";

export default function ProfileSpotlight({ project }: { project: ProjectSummary }) {
  return (
    <Link to={`/projects/${project.id}`} className="profile-spotlight">
      <ProjectCover project={project} sizes="(min-width: 51rem) 27rem, 100vw" />
      <div className="profile-spotlight-words">
        <p className="profile-spotlight-label">
          <Icon name="flare" size={15} className="fill-current" />
          Currently worldbuilding
        </p>
        <div className="profile-spotlight-line">
          <h2 className="profile-spotlight-title" {...getTextAttributes(project.title)}>
            {project.title}
          </h2>
          <Icon name="arrowRight" size={21} />
        </div>
      </div>
    </Link>
  );
}
