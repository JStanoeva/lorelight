import Icon from "../../../shared/components/Icon.tsx";
import type { Tables } from "../../../lib/database.types.ts";
import { getRibbon } from "../utils/projectCover.ts";
import "../styles/project-ribbon.css";

// The bookmark over a project's picture. The parent must be `relative overflow-hidden`.
export default function ProjectRibbon({ project }: { project: Pick<Tables<"projects">, "cover_art" | "genre"> }) {
  const ribbon = getRibbon(project);

  return ribbon ? (
    <span className="project-ribbon" style={{ backgroundColor: ribbon.ribbon }}>
      <Icon name={ribbon.icon} size={19} />
    </span>
  ) : null;
}
