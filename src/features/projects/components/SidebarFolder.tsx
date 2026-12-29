import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import ActionsMenu from "../../../shared/components/ActionsMenu.tsx";
import type { MenuAction } from "../../../shared/components/ActionsMenu.tsx";
import ConfirmDialog from "../../../shared/components/ConfirmDialog.tsx";
import WriterText from "../../../shared/components/WriterText.tsx";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import { folderService } from "../services/folderService.ts";
import type { LoreFolder } from "../services/folderService.ts";
import { MAX_FOLDER_LEVELS } from "../utils/folderValidation.ts";
import { getNewEntryPath } from "../utils/projectContents.ts";
import type { FolderNode } from "../utils/projectContents.ts";
import FolderNameForm from "./FolderNameForm.tsx";
import FolderToggle from "./FolderToggle.tsx";
import SidebarEntry from "./SidebarEntry.tsx";

function getDeleteFolderText(entryCount: number, hasSubfolders: boolean) {
  if (entryCount === 0 && !hasSubfolders) {
    return "The folder is empty.";
  }

  const sentences = [];
  if (entryCount > 0) {
    sentences.push(
      entryCount === 1
        ? "The entry directly in it moves to Unfiled."
        : `The ${entryCount} entries directly in it move to Unfiled.`,
    );
  }
  if (hasSubfolders) {
    sentences.push(
      "Its subfolders move up one level with everything in them. If a name is taken there, the folder gets a number.",
    );
  }
  return [...sentences, "No lore is deleted."].join(" ");
}

interface SidebarFolderProps {
  node: FolderNode;
  level?: number;
  folders: LoreFolder[];
  projectEntries: ProjectLoreEntry[];
  isOwner: boolean;
  isSearching: boolean;
  activeEntryId?: string;
  openIds: string[];
  onToggle: (folderId: string) => void;
  onCreateFolder: (name: string, parentId: string) => Promise<void>;
  onFolderSaved: (folder: LoreFolder) => void;
  onFolderDeleted: (folder: LoreFolder) => void;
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
    openIds,
    onToggle,
    onCreateFolder,
    onFolderSaved,
    onFolderDeleted,
  } = props;
  const { folder } = node;

  const [isRenaming, setIsRenaming] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const toggleRef = useRef<HTMLButtonElement>(null);

  const listId = `ws-folder-${folder.id}`;
  const isOpen = openIds.includes(folder.id);
  const isExpanded = isOpen || isSearching;
  const siblings = folders.filter((item) => item.parent_id === folder.parent_id);
  const subfolders = folders.filter((item) => item.parent_id === folder.id);

  async function handleRename(name: string) {
    const renamed = await folderService.renameFolder(folder.id, name);

    if (!renamed) {
      return "This folder no longer exists.";
    }

    onFolderSaved(renamed);
    closeRename();
  }

  // The row replaces the form again; flushSync renders it first, so it can take focus
  function closeRename() {
    flushSync(() => setIsRenaming(false));
    toggleRef.current?.focus();
  }

  function openCreate() {
    if (!isOpen) {
      onToggle(folder.id);
    }
    setIsCreating(true);
  }

  async function handleCreate(name: string) {
    await onCreateFolder(name, folder.id);
    setIsCreating(false);
  }

  function closeCreate() {
    setIsCreating(false);
    toggleRef.current?.focus();
  }

  function openDelete() {
    setDeleteError("");
    setIsDeleteOpen(true);
  }

  async function handleDelete() {
    setIsDeleting(true);
    setDeleteError("");

    try {
      const deleted = await folderService.deleteFolder(folder.id);

      if (!deleted) {
        setDeleteError("This folder no longer exists.");
        setIsDeleting(false);
        return;
      }

      // The folder leaves the list, so this component (and the dialog) disappear
      onFolderDeleted(folder);
    } catch (error) {
      setDeleteError(getErrorMessage(error));
      setIsDeleting(false);
    }
  }

  const actions: MenuAction[] = [
    { label: "New lore entry", icon: "plus", to: getNewEntryPath(folder.project_id, folder.id) },
    ...(level < MAX_FOLDER_LEVELS
      ? [{ label: "New subfolder", icon: "newFolder", onSelect: openCreate } satisfies MenuAction]
      : []),
    { label: "Rename", icon: "pencil", onSelect: () => setIsRenaming(true) },
    { label: "Delete folder", icon: "trash", onSelect: openDelete, isDanger: true },
  ];

  return (
    <li className="ws-branch">
      {isRenaming ? (
        <FolderNameForm
          label={`New name for the folder ${folder.name}`}
          initialName={folder.name}
          siblings={siblings}
          folderId={folder.id}
          onSave={handleRename}
          onCancel={closeRename}
          onLeave={() => setIsRenaming(false)}
        />
      ) : (
        <div className="ws-row">
          <FolderToggle
            ref={toggleRef}
            name={folder.name}
            icon="folder"
            entryCount={node.entryCount}
            isExpanded={isExpanded}
            listId={listId}
            onToggle={() => onToggle(folder.id)}
          />
          {isOwner && <ActionsMenu label={`Actions for the folder ${folder.name}`} actions={actions} />}
        </div>
      )}

      <ul id={listId} className={level === 1 ? undefined : "ws-nested"} hidden={!isExpanded}>
        {isCreating && (
          <li className="ws-branch ws-nested">
            <FolderNameForm
              label={`Name of the new folder in ${folder.name}`}
              siblings={subfolders}
              onSave={handleCreate}
              onCancel={closeCreate}
              onLeave={() => setIsCreating(false)}
            />
          </li>
        )}

        {node.subfolders.map((subfolder) => (
          <SidebarFolder key={subfolder.folder.id} {...props} node={subfolder} level={level + 1} />
        ))}

        {node.entries.map((entry) => (
          <SidebarEntry key={entry.id} entry={entry} isActive={entry.id === activeEntryId} />
        ))}

        {!isCreating && node.subfolders.length === 0 && node.entries.length === 0 && (
          <li className="ws-note">Empty folder</li>
        )}
      </ul>

      {isDeleteOpen && (
        <ConfirmDialog
          isOpen
          title={<>Delete the folder "<WriterText text={folder.name} />"?</>}
          error={deleteError}
          confirmLabel="Delete folder"
          isPending={isDeleting}
          onConfirm={handleDelete}
          onCancel={() => setIsDeleteOpen(false)}
        >
          {getDeleteFolderText(
            projectEntries.filter((entry) => entry.folder_id === folder.id).length,
            subfolders.length > 0,
          )}
        </ConfirmDialog>
      )}
    </li>
  );
}
