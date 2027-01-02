import type { ReactNode } from "react";
import { Link } from "react-router";
import Icon from "../../../shared/components/Icon.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import type { Tables } from "../../../lib/database.types.ts";
import { getEntryTitle } from "../utils/entryTitle.ts";
import { getCategory } from "../utils/getCategory.ts";
import "../styles/lore-list-item.css";

interface LoreListItemProps {
  entry: Pick<Tables<"lore_entries">, "id" | "title" | "category" | "excerpt"> & {
    project: Pick<Tables<"projects">, "id" | "title">;
  };
  // What stands at the end of the line
  children?: ReactNode;
}

// An entry as one line of a list
export default function LoreListItem({ entry, children }: LoreListItemProps) {
  const { excerpt, project } = entry;
  const title = getEntryTitle(entry);
  const category = getCategory(entry.category);

  return (
    <article className="lore-item">
      <span className={`lore-item-mark ${category.starClassName}`}>
        <Icon name={category.icon} size={24} />
      </span>
      <div className="lore-item-words">
        <p className="lore-item-facts">
          <span>{category.label}</span>
          <Link to={`/projects/${project.id}`} {...getTextAttributes(project.title)}>
            <span className="sr-only">Project: </span>
            {project.title}
          </Link>
        </p>
        <h2 className="lore-item-title" {...getTextAttributes(title)}>
          {/* .card-link stretches the link over the whole row */}
          <Link to={`/lore/${entry.id}`} className="card-link">
            {title}
          </Link>
        </h2>
        {excerpt && (
          <p className="lore-item-excerpt" {...getTextAttributes(excerpt)}>
            {excerpt}
          </p>
        )}
      </div>
      {children}
    </article>
  );
}
