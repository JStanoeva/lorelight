import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import ConfirmDialog from "../../../shared/components/ConfirmDialog.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import WriterText from "../../../shared/components/WriterText.tsx";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import { folderService } from "../services/folderService.ts";
import type { LoreFolder } from "../services/folderService.ts";
import { getNewEntryPath } from "../utils/projectContents.ts";
import FolderMenu from "./FolderMenu.tsx";
import FolderNameForm from "./FolderNameForm.tsx";
import SidebarEntry from "./SidebarEntry.tsx";

function getDeleteFolderText(entryCount: number) {
  if (entryCount === 0) return "The folder is empty.";
  if (entryCount === 1) return "Its lore entry stays in the project, outside any folder. No lore is deleted.";
  return `Its ${entryCount} lore entries stay in the project, outside any folder. No lore is deleted.`;
}

interface SidebarFolderProps {
  folder: LoreFolder;
  folders: LoreFolder[];
  entries: ProjectLoreEntry[];
  entryCount: number;
  projectId: string;
  isOwner: boolean;
  isFiltering: boolean;
  activeEntryId?: string;
  onNavigate: () => void;
  onFolderSaved: (folder: LoreFolder) => void;
  onFolderDeleted: (folderId: string) => void;
}

// `entries` are the ones shown now (the filter may hide some); `entryCount` counts them all
export default function SidebarFolder({
  folder,
  folders,
  entries,
  entryCount,
  projectId,
  isOwner,
  isFiltering,
  activeEntryId,
  onNavigate,
  onFolderSaved,
  onFolderDeleted,
}: SidebarFolderProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [isRenaming, setIsRenaming] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const toggleRef = useRef<HTMLButtonElement>(null);
  const listId = `ws-folder-${folder.id}`;

  const isExpanded = isOpen || isFiltering;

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
      onFolderDeleted(folder.id);
    } catch (error) {
      setDeleteError(getErrorMessage(error));
      setIsDeleting(false);
    }
  }

  return (
    <li>
      {isRenaming ? (
        <FolderNameForm
          label={`New name for the folder ${folder.name}`}
          initialName={folder.name}
          folders={folders}
          folderId={folder.id}
          onSave={handleRename}
          onCancel={closeRename}
        />
      ) : (
        <div className="ws-folder-row">
          <button
            ref={toggleRef}
            type="button"
            className="ws-folder-toggle"
            aria-expanded={isExpanded}
            aria-controls={listId}
            onClick={() => setIsOpen(!isOpen)}
          >
            <Icon name="chevronRight" size={14} className="ws-chevron" />
            <Icon name="folder" className="ws-folder-icon" />
            <span className="ws-folder-name" {...getTextAttributes(folder.name)}>
              {folder.name}
            </span>
            <span className="ws-folder-count">
              {entries.length}
              <span className="sr-only"> {entries.length === 1 ? "entry" : "entries"}</span>
            </span>
          </button>
          {isOwner && (
            <FolderMenu
              folderId={folder.id}
              folderName={folder.name}
              newEntryPath={getNewEntryPath(projectId, folder.id)}
              onRename={() => setIsRenaming(true)}
              onDelete={openDelete}
            />
          )}
        </div>
      )}

      <ul id={listId} className="ws-folder-entries" hidden={!isExpanded}>
        {entries.length === 0 && <li className="ws-tree-note">Empty folder</li>}
        {entries.map((entry) => (
          <SidebarEntry
            key={entry.id}
            entry={entry}
            isOwner={isOwner}
            isActive={entry.id === activeEntryId}
            onNavigate={onNavigate}
          />
        ))}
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
          {getDeleteFolderText(entryCount)}
        </ConfirmDialog>
      )}
    </li>
  );
}
