import type { ReactNode } from "react";
import type { Tables } from "../../../lib/database.types.ts";
import ProjectCover from "./ProjectCover.tsx";
import ProjectRibbon from "./ProjectRibbon.tsx";

interface ProjectBannerProps {
  project: Pick<Tables<"projects">, "cover_url" | "cover_art" | "genre">;
  children?: ReactNode;
}

export default function ProjectBanner({ project, children }: ProjectBannerProps) {
  return (
    <div className="ws-banner">
      <ProjectCover project={project} sizes="(min-width: 1001px) 55rem, 100vw" />
      <ProjectRibbon project={project} />
      {children}
    </div>
  );
}
