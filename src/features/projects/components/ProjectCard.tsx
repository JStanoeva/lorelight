import { Link } from "react-router";
import VisibilityFlag from "../../lore/components/VisibilityFlag.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import RelativeTime from "../../../shared/components/RelativeTime.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import type { ProjectSummary } from "../services/projectService.ts";
import { getRibbon } from "../utils/projectCover.ts";
import { getFormatLabel, getGenreLabel } from "../utils/projectLabels.ts";
import ProjectCover from "./ProjectCover.tsx";
import "../styles/project-card.css";

interface ProjectCardProps {
  project: ProjectSummary;
  // "row" is the same card lying down, for a list
  layout?: "card" | "row";
  showVisibility?: boolean;
  headingLevel?: 2 | 3;
}

export default function ProjectCard({
  project,
  layout = "card",
  showVisibility = false,
  headingLevel = 2,
}: ProjectCardProps) {
  const Title = headingLevel === 3 ? "h3" : "h2";
  const isRow = layout === "row";
  const ribbon = getRibbon(project);
  const kinds = [getFormatLabel(project.format), getGenreLabel(project.genre)].filter(Boolean);

  return (
    <article className={isRow ? "project-card project-card-row" : "project-card"}>
      <div className="project-card-art">
        <ProjectCover project={project} sizes={isRow ? "12rem" : "(min-width: 42.5625rem) 28rem, 100vw"} />
        {!isRow && ribbon && (
          <span className="project-ribbon" style={{ backgroundColor: ribbon.ribbon }}>
            <Icon name={ribbon.icon} size={19} />
          </span>
        )}
      </div>

      <div className="project-card-info">
        <div className="min-w-0">
          <Title className="project-card-title" {...getTextAttributes(project.title)}>
            {/* .card-link stretches the link over the whole card */}
            <Link to={`/projects/${project.id}`} className="card-link">
              {project.title}
            </Link>
          </Title>
          <p className="project-card-kind">{kinds.join(" · ")}</p>
        </div>

        <div className="project-card-meta">
          <span className="project-card-facts">
            <Icon name="book" size={16} />
            <span>
              {project.lore_count} {project.lore_count === 1 ? "entry" : "entries"}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <span className="sr-only">Edited </span>
              <RelativeTime date={project.last_edited_at} />
            </span>
          </span>
          {showVisibility && <VisibilityFlag visibility={project.is_public ? "public" : "private"} />}
        </div>
      </div>
    </article>
  );
}
