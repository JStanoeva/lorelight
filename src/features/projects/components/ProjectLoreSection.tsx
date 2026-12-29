import { Link } from "react-router";
import CategoryLabel from "../../lore/components/CategoryLabel.tsx";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import EmptyState from "../../../shared/components/EmptyState.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import type { EntryOrder } from "../constants/entryOrders.ts";
import type { ProjectDragging } from "../hooks/useProjectDragging.ts";
import { getNewEntryPath } from "../utils/projectContents.ts";
import DraggableRow from "./DraggableRow.tsx";
import EntryOrderSelect from "./EntryOrderSelect.tsx";

interface ProjectLoreSectionProps {
  projectId: string;
  entries: ProjectLoreEntry[];
  order: EntryOrder;
  isOwner: boolean;
  // Missing for visitors
  dragging?: ProjectDragging;
  onOrderChange: (order: EntryOrder) => void;
}

export default function ProjectLoreSection({
  projectId,
  entries,
  order,
  isOwner,
  dragging,
  onOrderChange,
}: ProjectLoreSectionProps) {
  return (
    <section className="ws-lore" aria-labelledby="ws-lore-heading">
      <div className="ws-lore-head">
        <h2 id="ws-lore-heading">Lore</h2>
        <span className="ws-lore-count">
          {entries.length}
          <span className="sr-only"> {entries.length === 1 ? "entry" : "entries"}</span>
        </span>

        <div className="ws-lore-tools">
          {/* Shown only while the sidebar, which has the same one, is put away */}
          {entries.length > 0 && (
            <span className="ws-lore-order">
              <EntryOrderSelect order={order} onChange={onOrderChange} />
            </span>
          )}
          {isOwner && (
            <Link to={getNewEntryPath(projectId)} className="btn btn-primary">
              <Icon name="plus" />
              New entry
            </Link>
          )}
        </div>
      </div>

      {entries.length === 0 ? (
        isOwner ? (
          <EmptyState title="A blank page" text="Add a character, a place or a piece of history to begin." />
        ) : (
          <EmptyState title="No public entries yet" text="This project has no published lore." />
        )
      ) : (
        <ul>
          {entries.map((entry) => (
            <li key={entry.id}>
              <DraggableRow
                className="ws-index-item"
                dragging={dragging}
                item={{ type: "entry", id: entry.id }}
                target={{ type: "index", id: entry.id }}
              >
                <Link to={`/lore/${entry.id}`} className="ws-index-row">
                  <CategoryLabel value={entry.category} />
                  <span className="ws-index-title" {...getTextAttributes(entry.title)}>
                    {entry.title}
                  </span>
                  <Icon name="chevronRight" />
                </Link>
              </DraggableRow>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
