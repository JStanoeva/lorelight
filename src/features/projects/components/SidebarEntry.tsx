import { useState } from "react";
import { Link } from "react-router";
import DeleteLoreDialog from "../../lore/components/DeleteLoreDialog.tsx";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import { getEntryTitle } from "../../lore/utils/entryTitle.ts";
import { getCategory } from "../../lore/utils/getCategory.ts";
import { getLoreTitleError } from "../../lore/utils/loreValidation.ts";
import type { MenuAction } from "../../../shared/components/ActionsMenu.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import WriterText from "../../../shared/components/WriterText.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import type { ProjectDragging } from "../hooks/useProjectDragging.ts";
import type { ProjectEditing } from "../hooks/useProjectEditing.ts";
import type { LoreFolder } from "../services/folderService.ts";
import type { DragItem } from "../utils/dropTarget.ts";
import { getFolderLabel, getFoldersInOrder } from "../utils/projectContents.ts";
import MoveDialog from "./MoveDialog.tsx";
import type { MovePlace } from "./MoveDialog.tsx";
import SidebarRow from "./SidebarRow.tsx";

// Every folder with the way to it, then Unfiled
function getEntryPlaces(folders: LoreFolder[], currentId: string | null): MovePlace[] {
  return [
    ...getFoldersInOrder(folders).map(({ id }) => ({
      id,
      name: getFolderLabel(folders, id),
      icon: "folder" as const,
      isCurrent: id === currentId,
    })),
    { id: null, name: "Unfiled", icon: "page", isCurrent: currentId === null },
  ];
}

interface SidebarEntryProps {
  entry: ProjectLoreEntry;
  // The entries it stands with, in the order of the page
  siblings: ProjectLoreEntry[];
  projectEntries: ProjectLoreEntry[];
  folders: LoreFolder[];
  isActive: boolean;
  isOwner: boolean;
  isSearching: boolean;
  editing: ProjectEditing;
  dragging?: ProjectDragging;
}

export default function SidebarEntry({
  entry,
  siblings,
  projectEntries,
  folders,
  isActive,
  isOwner,
  isSearching,
  editing,
  dragging,
}: SidebarEntryProps) {
  const [openDialog, setOpenDialog] = useState<"move" | "delete" | null>(null);
  const { icon } = getCategory(entry.category);
  const title = getEntryTitle(entry, projectEntries);
  const item: DragItem = { type: "entry", id: entry.id };

  // A search shows only some of them, so there's no place to move to
  const index = siblings.indexOf(entry);
  const previous = isSearching ? undefined : siblings[index - 1];
  const next = isSearching ? undefined : siblings[index + 1];

  function moveBeside(besideId: string, isAfter: boolean) {
    editing.drop(item, { parentId: entry.folder_id, place: { besideId, isAfter } });
  }

  const actions: MenuAction[] = [
    { label: "Rename", icon: "pencil", onSelect: () => editing.openRename(entry.id) },
    { label: "Duplicate", icon: "copy", onSelect: () => editing.duplicateEntry(entry.id) },
    { label: "Move to…", icon: "move", onSelect: () => setOpenDialog("move") },
  ];
  if (previous) {
    actions.push({ label: "Move up", icon: "arrowUp", onSelect: () => moveBeside(previous.id, false) });
  }
  if (next) {
    actions.push({ label: "Move down", icon: "arrowDown", onSelect: () => moveBeside(next.id, true) });
  }
  actions.push({ label: "Delete entry", icon: "trash", onSelect: () => setOpenDialog("delete"), isDanger: true });

  return (
    <li>
      <SidebarRow
        id={entry.id}
        label={`the entry ${title}`}
        name={entry.title}
        icon={icon}
        className={isActive ? "ws-entry-row is-active" : "ws-entry-row"}
        isOwner={isOwner}
        actions={actions}
        editing={editing}
        dragging={dragging}
        item={item}
        target={isSearching ? undefined : { type: "entry", id: entry.id }}
        validate={getLoreTitleError}
        onRename={(newTitle) => editing.renameEntry(entry.id, newTitle)}
      >
        <Link
          id={`ws-${entry.id}`}
          to={`/lore/${entry.id}`}
          className="ws-entry"
          aria-current={isActive ? "page" : undefined}
        >
          <span className="ws-sign">
            <Icon name="grip" size={15} className="ws-grip" />
            <Icon name={icon} size={15} />
          </span>
          <span className="ws-name" {...getTextAttributes(entry.title)}>
            {title}
          </span>
        </Link>
      </SidebarRow>

      {isOwner && openDialog === "move" && (
        <MoveDialog
          title="Move entry"
          places={getEntryPlaces(folders, entry.folder_id)}
          onMove={(parentId) => editing.moveEntry(entry.id, { parentId })}
          onClose={() => setOpenDialog(null)}
        >
          Choose a folder for <WriterText text={title} />.
        </MoveDialog>
      )}
      {isOwner && openDialog === "delete" && (
        <DeleteLoreDialog
          entry={{ id: entry.id, title }}
          onCancel={() => setOpenDialog(null)}
          onDeleted={() => editing.handleEntryDeleted(entry.id, title)}
        />
      )}
    </li>
  );
}
