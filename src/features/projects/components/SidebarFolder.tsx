import { useState } from "react";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import type { MenuAction } from "../../../shared/components/ActionsMenu.tsx";
import WriterText from "../../../shared/components/WriterText.tsx";
import type { OpenFolders } from "../hooks/useOpenFolders.ts";
import type { ProjectDragging } from "../hooks/useProjectDragging.ts";
import type { ProjectEditing } from "../hooks/useProjectEditing.ts";
import type { LoreFolder } from "../services/folderService.ts";
import { canPlaceFolder } from "../utils/arrangement.ts";
import type { DragItem } from "../utils/dropTarget.ts";
import { isFolderNameTaken, MAX_FOLDER_LEVELS, validateFolderName } from "../utils/folderValidation.ts";
import {
  getFolderLabel,
  getFoldersInOrder,
  isArranged,
  sortFolders,
} from "../utils/projectContents.ts";
import type { FolderNode } from "../utils/projectContents.ts";
import DeleteFolderDialog from "./DeleteFolderDialog.tsx";
import FolderToggle from "./FolderToggle.tsx";
import MoveDialog from "./MoveDialog.tsx";
import type { MovePlace } from "./MoveDialog.tsx";
import NameForm from "./NameForm.tsx";
import SidebarEntry from "./SidebarEntry.tsx";
import SidebarRow from "./SidebarRow.tsx";

// The top level and every folder with room for this one
function getFolderPlaces(folders: LoreFolder[], folder: LoreFolder): MovePlace[] {
  return [null, ...getFoldersInOrder(folders).map(({ id }) => id)]
    .filter((id) => id !== folder.parent_id && canPlaceFolder(folders, folder.id, id))
    .map((id) => ({
      id,
      name: getFolderLabel(folders, id) || "Project level",
      icon: id ? "folder" : "book",
      isNameTaken: isFolderNameTaken(
        folder.name,
        folders.filter((item) => item.parent_id === id),
        folder.id,
      ),
    }));
}

interface SidebarFolderProps {
  node: FolderNode;
  level?: number;
  folders: LoreFolder[];
  projectEntries: ProjectLoreEntry[];
  isOwner: boolean;
  isSearching: boolean;
  activeEntryId?: string;
  openFolders: OpenFolders;
  editing: ProjectEditing;
  dragging?: ProjectDragging;
  onCreateFolder: (parentId: string) => void;
}

// Draws itself again for every folder inside it. `node` holds what's shown now (a search hides
// some of it), `projectEntries` is all the project's lore.
export default function SidebarFolder(props: SidebarFolderProps) {
  const {
    node,
    level = 1,
    folders,
    projectEntries,
    isOwner,
    isSearching,
    activeEntryId,
    openFolders,
    editing,
    dragging,
    onCreateFolder,
  } = props;
  const { folder } = node;
  const item: DragItem = { type: "folder", id: folder.id };
  const { openForm } = editing;

  const [openDialog, setOpenDialog] = useState<"move" | "delete" | null>(null);

  const listId = `ws-folder-${folder.id}`;
  const isExpanded = openFolders.openIds.includes(folder.id) || isSearching;
  const isCreating = isOwner && openForm?.type === "create" && openForm.parentId === folder.id;
  const subfolders = folders.filter((item) => item.parent_id === folder.id);
  const siblings = sortFolders(folders.filter((item) => item.parent_id === folder.parent_id));

  // A search shows only some of them, so there's no place to move to
  const index = siblings.indexOf(folder);
  const previous = isSearching ? undefined : siblings[index - 1];
  const next = isSearching ? undefined : siblings[index + 1];

  function moveBeside(besideId: string, isAfter: boolean) {
    editing.drop(item, { parentId: folder.parent_id, place: { besideId, isAfter } });
  }

  const actions: MenuAction[] = [
    { label: "New lore entry", icon: "plus", onSelect: () => editing.createEntry(folder.id) },
  ];
  if (level < MAX_FOLDER_LEVELS) {
    actions.push({ label: "New subfolder", icon: "newFolder", onSelect: () => onCreateFolder(folder.id) });
  }
  actions.push({ label: "Rename", icon: "pencil", onSelect: () => editing.openRename(folder.id) });
  if (folders.length > 1) {
    actions.push({ label: "Move to…", icon: "move", onSelect: () => setOpenDialog("move") });
  }
  if (previous) {
    actions.push({ label: "Move up", icon: "arrowUp", onSelect: () => moveBeside(previous.id, false) });
  }
  if (next) {
    actions.push({ label: "Move down", icon: "arrowDown", onSelect: () => moveBeside(next.id, true) });
  }
  if (isArranged(folders)) {
    actions.push({
      label: "Sort folders A–Z",
      icon: "sort",
      onSelect: () => editing.sortFoldersByName(folder.id),
    });
  }
  actions.push({ label: "Delete folder", icon: "trash", onSelect: () => setOpenDialog("delete"), isDanger: true });

  const places = openDialog === "move" ? getFolderPlaces(folders, folder) : [];

  return (
    <li className="ws-branch">
      <SidebarRow
        id={folder.id}
        label={`the folder ${folder.name}`}
        name={folder.name}
        icon="folder"
        isOwner={isOwner}
        actions={actions}
        editing={editing}
        dragging={dragging}
        item={isSearching ? undefined : item}
        target={{ type: "folder", id: folder.id }}
        onWait={isExpanded ? undefined : () => openFolders.reveal(folder.id)}
        validate={(name) => validateFolderName(name, siblings, folder.id)}
        onRename={(name) => editing.renameFolder(folder.id, name)}
      >
        <FolderToggle
          id={`ws-${folder.id}`}
          name={folder.name}
          icon="folder"
          entryCount={node.entryCount}
          isExpanded={isExpanded}
          listId={listId}
          onToggle={() => openFolders.toggle(folder.id)}
        />
      </SidebarRow>

      <ul id={listId} className={level === 1 ? undefined : "ws-nested"} hidden={!isExpanded}>
        {isCreating && (
          <li className="ws-branch ws-nested">
            <NameForm
              label={`Name of the new folder in ${folder.name}`}
              icon="folder"
              validate={(name) => validateFolderName(name, subfolders)}
              onSave={(name) => editing.createFolder(name, folder.id)}
              onCancel={editing.cancelForm}
              onLeave={editing.closeForm}
            />
          </li>
        )}

        {node.subfolders.map((subfolder) => (
          <SidebarFolder key={subfolder.folder.id} {...props} node={subfolder} level={level + 1} />
        ))}

        {node.entries.map((entry) => (
          <SidebarEntry
            key={entry.id}
            entry={entry}
            siblings={node.entries}
            projectEntries={projectEntries}
            folders={folders}
            isActive={entry.id === activeEntryId}
            isOwner={isOwner}
            isSearching={isSearching}
            editing={editing}
            dragging={dragging}
          />
        ))}

        {!isCreating && node.subfolders.length === 0 && node.entries.length === 0 && (
          <li className="ws-note">Empty folder</li>
        )}
      </ul>

      {isOwner && openDialog === "move" && (
        <MoveDialog
          title="Move folder"
          places={places}
          onMove={(parentId) => editing.moveFolder(folder.id, { parentId })}
          onClose={() => setOpenDialog(null)}
        >
          {places.length > 0 ? "Choose a new place for" : "There's no other place for"}{" "}
          <WriterText text={folder.name} /> and everything in it. Folders can be {MAX_FOLDER_LEVELS} levels deep.
        </MoveDialog>
      )}
      {isOwner && openDialog === "delete" && (
        <DeleteFolderDialog
          name={folder.name}
          entryCount={projectEntries.filter((entry) => entry.folder_id === folder.id).length}
          hasSubfolders={subfolders.length > 0}
          onDelete={() => editing.deleteFolder(folder)}
          onCancel={() => setOpenDialog(null)}
        />
      )}
    </li>
  );
}
