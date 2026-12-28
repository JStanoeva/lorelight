import { Link } from "react-router";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import { getCategory } from "../../lore/utils/getCategory.ts";
import Icon from "../../../shared/components/Icon.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";

interface SidebarEntryProps {
  entry: ProjectLoreEntry;
  isOwner: boolean;
  isActive: boolean;
  onNavigate: () => void;
}

export default function SidebarEntry({ entry, isOwner, isActive, onNavigate }: SidebarEntryProps) {
  const category = getCategory(entry.category);
  const isPrivate = isOwner && !entry.is_public;

  return (
    <li>
      <Link
        to={`/lore/${entry.id}`}
        className={isActive ? "ws-entry is-active" : "ws-entry"}
        aria-current={isActive ? "page" : undefined}
        onClick={onNavigate}
      >
        <Icon name="star" size={12} className={category.starClassName} />
        <span className="ws-entry-title" {...getTextAttributes(entry.title)}>
          {entry.title}
        </span>
        {isPrivate && (
          <span className="ws-entry-lock">
            <Icon name="lock" size={13} />
            <span className="sr-only">(private)</span>
          </span>
        )}
      </Link>
    </li>
  );
}
