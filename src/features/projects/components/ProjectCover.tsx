import CoverImage from "../../../shared/components/CoverImage.tsx";
import DrawnPicture from "../../../shared/components/DrawnPicture.tsx";
import type { Tables } from "../../../lib/database.types.ts";
import { getDrawnCover } from "../utils/projectCover.ts";

interface ProjectCoverProps {
  project: Pick<Tables<"projects">, "cover_url" | "cover_art" | "genre">;
  sizes: string;
}

// The writer's own picture, else a drawing. The parent sets the size and must be
// `relative overflow-hidden`.
export default function ProjectCover({ project, sizes }: ProjectCoverProps) {
  return (
    <CoverImage src={project.cover_url} placeholder={<DrawnPicture name={getDrawnCover(project)} sizes={sizes} />} />
  );
}
