import { Link } from "react-router";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import { getCategory } from "../../lore/utils/getCategory.ts";
import Icon from "../../../shared/components/Icon.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";

interface SidebarEntryProps {
  entry: ProjectLoreEntry;
  isActive: boolean;
}

export default function SidebarEntry({ entry, isActive }: SidebarEntryProps) {
  return (
    <li className={isActive ? "ws-row is-active" : "ws-row"}>
      <Link to={`/lore/${entry.id}`} className="ws-entry" aria-current={isActive ? "page" : undefined}>
        <Icon name={getCategory(entry.category).icon} size={15} />
        <span className="ws-name" {...getTextAttributes(entry.title)}>
          {entry.title}
        </span>
      </Link>
    </li>
  );
}
