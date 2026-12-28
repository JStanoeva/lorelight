import type { Ref } from "react";
import { Link } from "react-router";
import VisibilityBadge from "../../lore/components/VisibilityBadge.tsx";
import CoverImage from "../../../shared/components/CoverImage.tsx";
import CreatorLink from "../../../shared/components/CreatorLink.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import { formatDate } from "../../../shared/utils/formatDate.ts";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import type { ProjectDetails } from "../services/projectService.ts";
import { formatEntryCount } from "../utils/projectContents.ts";
import { getFormatLabel, getGenreLabel } from "../utils/projectLabels.ts";

interface ProjectHeaderProps {
  headingRef: Ref<HTMLHeadingElement>;
  project: ProjectDetails;
  entryCount: number;
  isOwner: boolean;
  onDelete: () => void;
}

export default function ProjectHeader({ headingRef, project, entryCount, isOwner, onDelete }: ProjectHeaderProps) {
  const details = [getFormatLabel(project.format), getGenreLabel(project.genre)].filter(Boolean).join(" · ");

  return (
    <>
      <div className="ws-banner">
        <CoverImage src={project.cover_url} seed={project.id} />
      </div>

      <header className="ws-head">
        <div className="ws-head-text">
          <div className="ws-kicker">
            {isOwner && <VisibilityBadge visibility={project.is_public ? "public" : "private"} />}
            {details && <span className="ws-details">{details}</span>}
          </div>

          {/* tabIndex -1: it can take focus from code (after Try again), but isn't a Tab stop */}
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="page-title ws-title"
            {...getTextAttributes(project.title)}
          >
            {project.title}
          </h1>

          <div className="ws-byline">
            <CreatorLink userId={project.owner_id} profile={project.owner} />
            <span className="ws-byline-meta">
              <span>Started {formatDate(project.created_at)}</span>
              <span>{formatEntryCount(entryCount)}</span>
            </span>
          </div>
        </div>

        {isOwner && (
          <div className="ws-actions">
            <Link to={`/projects/${project.id}/edit`} className="btn btn-ghost">
              <Icon name="pencil" />
              Edit
            </Link>
            <button type="button" className="btn btn-danger" onClick={onDelete}>
              <Icon name="trash" />
              Delete
            </button>
          </div>
        )}
      </header>

      {project.description && (
        <p className="ws-description" {...getTextAttributes(project.description)}>
          {project.description}
        </p>
      )}
    </>
  );
}
