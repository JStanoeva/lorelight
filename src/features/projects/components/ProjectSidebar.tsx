import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import ActionsMenu from "../../../shared/components/ActionsMenu.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import type { EntryOrder } from "../constants/entryOrders.ts";
import { folderService } from "../services/folderService.ts";
import type { LoreFolder } from "../services/folderService.ts";
import type { ProjectDetails } from "../services/projectService.ts";
import { filterEntries, getFolderPath, getFolderTree, getNewEntryPath } from "../utils/projectContents.ts";
import EntryOrderSelect from "./EntryOrderSelect.tsx";
import FolderNameForm from "./FolderNameForm.tsx";
import FolderToggle from "./FolderToggle.tsx";
import SidebarEntry from "./SidebarEntry.tsx";
import SidebarFolder from "./SidebarFolder.tsx";

const UNFILED = "unfiled";

interface ProjectSidebarProps {
  project: ProjectDetails;
  folders: LoreFolder[];
  entries: ProjectLoreEntry[];
  order: EntryOrder;
  isOwner: boolean;
  activeEntryId?: string;
  onOrderChange: (order: EntryOrder) => void;
  onFolderSaved: (folder: LoreFolder) => void;
  onFolderDeleted: (folderId: string) => void;
  onDeleteProject: () => void;
}

export default function ProjectSidebar({
  project,
  folders,
  entries,
  order,
  isOwner,
  activeEntryId,
  onOrderChange,
  onFolderSaved,
  onFolderDeleted,
  onDeleteProject,
}: ProjectSidebarProps) {
  const [searchText, setSearchText] = useState("");
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  // Announced since the row is gone; count re-announces it even when two folders share a name
  const [deleted, setDeleted] = useState({ name: "", count: 0 });
  const treeRef = useRef<HTMLDivElement>(null);
  const searchId = useId();

  // A project opens with its first folder and the unfiled lore in view
  const [openIds, setOpenIds] = useState(() => {
    const [firstNode] = getFolderTree(folders, entries).folders;
    return firstNode ? [firstNode.folder.id, UNFILED] : [UNFILED];
  });

  // Opening an entry also opens the folders around it, set during render like the page's own data
  const [revealedEntryId, setRevealedEntryId] = useState<string>();
  if (activeEntryId !== revealedEntryId) {
    setRevealedEntryId(activeEntryId);
    const activeEntry = entries.find((entry) => entry.id === activeEntryId);
    if (activeEntry) {
      const pathIds = getFolderPath(folders, activeEntry.folder_id).map((folder) => folder.id);
      setOpenIds([...openIds, ...(pathIds.length > 0 ? pathIds : [UNFILED])]);
    }
  }

  // The search field is hidden without entries, so leftover text there must not hide every folder
  const isSearching = entries.length > 0 && searchText.trim() !== "";
  const shownEntries = isSearching ? filterEntries(entries, folders, searchText) : entries;
  const tree = getFolderTree(folders, shownEntries, isSearching);
  const isUnfiledShown = tree.unfiled.length > 0 || (isOwner && !isSearching);
  const isUnfiledExpanded = openIds.includes(UNFILED) || isSearching;

  function toggle(id: string) {
    setOpenIds(openIds.includes(id) ? openIds.filter((openId) => openId !== id) : [...openIds, id]);
  }

  // The form closes, so focus moves to the new folder (flushSync renders it first)
  async function createFolder(name: string, parentId: string | null) {
    const folder = await folderService.createFolder(project.id, name, parentId);
    flushSync(() => {
      onFolderSaved(folder);
      setSearchText("");
      setIsCreatingFolder(false);
    });
    treeRef.current?.querySelector<HTMLElement>(`[aria-controls="ws-folder-${folder.id}"]`)?.focus();
  }

  function closeFolderForm() {
    flushSync(() => setIsCreatingFolder(false));
    treeRef.current?.focus();
  }

  // Focus moves to the tree, not the page top; flushSync first removes the folder and its open
  // dialog, since nothing outside an open dialog can take focus
  function handleFolderDeleted(folder: LoreFolder) {
    flushSync(() => onFolderDeleted(folder.id));
    setDeleted((current) => ({ name: folder.name, count: current.count + 1 }));
    treeRef.current?.focus();
  }

  return (
    <nav id="ws-contents" aria-label="Project contents" className="ws-sidebar">
      <div className={activeEntryId ? "ws-row ws-project" : "ws-row ws-project is-active"}>
        <Link to={`/projects/${project.id}`} aria-current={activeEntryId ? undefined : "page"}>
          <Icon name="book" size={17} />
          <span className="ws-name" {...getTextAttributes(project.title)}>
            {project.title}
          </span>
        </Link>
        {isOwner && (
          <ActionsMenu
            label="Actions for the project"
            actions={[
              { label: "New folder", icon: "newFolder", onSelect: () => setIsCreatingFolder(true) },
              { label: "Delete project", icon: "trash", onSelect: onDeleteProject, isDanger: true },
            ]}
          />
        )}
      </div>

      {entries.length > 0 && (
        <>
          <div className="list-search ws-search">
            <Icon name="search" size={16} />
            <label htmlFor={searchId} className="sr-only">
              Find in project
            </label>
            <input
              id={searchId}
              type="search"
              placeholder="Find in project"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              autoComplete="off"
              {...getTextAttributes(searchText)}
            />
          </div>
          <p className="sr-only" aria-live="polite">
            {isSearching &&
              shownEntries.length > 0 &&
              `${shownEntries.length} ${shownEntries.length === 1 ? "match" : "matches"}`}
          </p>

          <div className="ws-tools">
            <EntryOrderSelect order={order} onChange={onOrderChange} />
            {folders.length > 0 && (
              <span className="flex">
                <button
                  type="button"
                  className="ws-tool"
                  aria-label="Expand all folders"
                  title="Expand all folders"
                  onClick={() => setOpenIds([UNFILED, ...folders.map((folder) => folder.id)])}
                >
                  <Icon name="expandAll" />
                </button>
                <button
                  type="button"
                  className="ws-tool"
                  aria-label="Collapse all folders"
                  title="Collapse all folders"
                  onClick={() => setOpenIds([])}
                >
                  <Icon name="collapseAll" />
                </button>
              </span>
            )}
          </div>
        </>
      )}

      {/* A short name, so focus landing here isn't read as every folder and entry inside */}
      <div ref={treeRef} className="ws-tree" tabIndex={-1} role="group" aria-label="Folders and entries">
        {isCreatingFolder && (
          <div className="ws-branch">
            <FolderNameForm
              label="Name of the new folder"
              siblings={folders.filter((folder) => folder.parent_id === null)}
              onSave={(name) => createFolder(name, null)}
              onCancel={closeFolderForm}
              onLeave={() => setIsCreatingFolder(false)}
            />
          </div>
        )}

        <ul>
          {tree.folders.map((node) => (
            <SidebarFolder
              key={node.folder.id}
              node={node}
              folders={folders}
              projectEntries={entries}
              isOwner={isOwner}
              isSearching={isSearching}
              activeEntryId={activeEntryId}
              openIds={openIds}
              onToggle={toggle}
              onCreateFolder={createFolder}
              onFolderSaved={onFolderSaved}
              onFolderDeleted={handleFolderDeleted}
            />
          ))}

          {isUnfiledShown && (
            <li className="ws-branch">
              <div className={isOwner ? "ws-row ws-unfiled" : "ws-row"}>
                <FolderToggle
                  name="Unfiled"
                  icon="page"
                  entryCount={tree.unfiled.length}
                  isExpanded={isUnfiledExpanded}
                  listId="ws-unfiled"
                  onToggle={() => toggle(UNFILED)}
                />
              </div>
              <ul id="ws-unfiled" hidden={!isUnfiledExpanded}>
                {tree.unfiled.map((entry) => (
                  <SidebarEntry key={entry.id} entry={entry} isActive={entry.id === activeEntryId} />
                ))}
              </ul>
            </li>
          )}
        </ul>

        {isSearching && shownEntries.length === 0 && (
          <p className="ws-note" role="status">
            Nothing here matches.
          </p>
        )}
        {!isOwner && entries.length === 0 && <p className="ws-note">No public lore yet.</p>}
      </div>

      {isOwner && (
        <Link to={getNewEntryPath(project.id)} className="ws-new-entry">
          <Icon name="plus" size={15} />
          New lore entry
        </Link>
      )}

      {/* Always rendered, so changes are noticed; a new key per delete re-announces the text */}
      <p role="status" className="sr-only">
        {deleted.name && <span key={deleted.count}>Deleted the folder “{deleted.name}”.</span>}
      </p>
    </nav>
  );
}
