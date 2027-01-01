import type { Ref } from "react";
import { Link } from "react-router";
import VisibilityFlag from "../../lore/components/VisibilityFlag.tsx";
import CancelledNote from "../../../shared/components/CancelledNote.tsx";
import CreatorLink from "../../../shared/components/CreatorLink.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import UnsavedNote from "../../../shared/components/UnsavedNote.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import type { ProjectDetails } from "../services/projectService.ts";
import { getFormatLabel, getGenreLabel } from "../utils/projectLabels.ts";
import ProjectBanner from "./ProjectBanner.tsx";

interface ProjectHeaderProps {
  headingRef: Ref<HTMLHeadingElement>;
  editLinkRef: Ref<HTMLAnchorElement>;
  project: ProjectDetails;
  isOwner: boolean;
  isUnsaved: boolean;
  // Cancel has just taken changes away, and they can still come back
  onBringBack?: () => void;
}

export default function ProjectHeader(props: ProjectHeaderProps) {
  const { headingRef, editLinkRef, project, isOwner, isUnsaved, onBringBack } = props;
  const details = [getFormatLabel(project.format), getGenreLabel(project.genre)].filter(Boolean);

  return (
    <header>
      <ProjectBanner project={project} />

      <div className="ws-meta">
        <p className="ws-details">
          {details.map((detail) => (
            <span key={detail}>{detail}</span>
          ))}
          {isOwner && (
            <span>
              <VisibilityFlag visibility={project.is_public ? "public" : "private"} />
            </span>
          )}
        </p>

        {isOwner ? (
          <Link ref={editLinkRef} to={`/projects/${project.id}/edit`} className="btn ws-edit">
            <Icon name="pencil" />
            Edit project
          </Link>
        ) : (
          <CreatorLink userId={project.owner_id} profile={project.owner} />
        )}
      </div>

      {isUnsaved && <UnsavedNote editPath={`/projects/${project.id}/edit`} />}
      {onBringBack && !isUnsaved && <CancelledNote onBringBack={onBringBack} />}

      {/* tabIndex -1: it can take focus from code (after Try again), but isn't a Tab stop */}
      <h1 ref={headingRef} tabIndex={-1} className="ws-title" {...getTextAttributes(project.title)}>
        {project.title}
      </h1>

      {project.description && (
        <p className="ws-description" {...getTextAttributes(project.description)}>
          {project.description}
        </p>
      )}
    </header>
  );
}
