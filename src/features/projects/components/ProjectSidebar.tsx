import { useId, useState } from "react";
import { Link } from "react-router";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import Icon from "../../../shared/components/Icon.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import type { EntryOrder } from "../constants/entryOrders.ts";
import { UNFILED } from "../hooks/useOpenFolders.ts";
import type { OpenFolders } from "../hooks/useOpenFolders.ts";
import type { ProjectDragging } from "../hooks/useProjectDragging.ts";
import type { ProjectEditing } from "../hooks/useProjectEditing.ts";
import type { LoreFolder } from "../services/folderService.ts";
import type { ProjectDetails } from "../services/projectService.ts";
import { validateFolderName } from "../utils/folderValidation.ts";
import { filterEntries, getFolderTree } from "../utils/projectContents.ts";
import { getProjectTitleError } from "../utils/projectValidation.ts";
import DraggableRow from "./DraggableRow.tsx";
import EntryOrderSelect from "./EntryOrderSelect.tsx";
import FolderToggle from "./FolderToggle.tsx";
import NameForm from "./NameForm.tsx";
import SidebarEntry from "./SidebarEntry.tsx";
import SidebarFolder from "./SidebarFolder.tsx";
import SidebarRow from "./SidebarRow.tsx";

interface ProjectSidebarProps {
  project: ProjectDetails;
  folders: LoreFolder[];
  entries: ProjectLoreEntry[];
  order: EntryOrder;
  isOwner: boolean;
  activeEntryId?: string;
  openFolders: OpenFolders;
  editing: ProjectEditing;
  // Missing for visitors
  dragging?: ProjectDragging;
  onOrderChange: (order: EntryOrder) => void;
  onDeleteProject: () => void;
}

export default function ProjectSidebar({
  project,
  folders,
  entries,
  order,
  isOwner,
  activeEntryId,
  openFolders,
  editing,
  dragging,
  onOrderChange,
  onDeleteProject,
}: ProjectSidebarProps) {
  const [searchText, setSearchText] = useState("");
  const searchId = useId();

  // The search field is hidden without entries, so leftover text there must not hide every folder
  const isSearching = entries.length > 0 && searchText.trim() !== "";
  const shownEntries = isSearching ? filterEntries(entries, folders, searchText) : entries;
  const tree = getFolderTree(folders, shownEntries, isSearching);
  const isUnfiledShown = tree.unfiled.length > 0 || (isOwner && !isSearching);
  const isUnfiledExpanded = openFolders.openIds.includes(UNFILED) || isSearching;
  const { openForm } = editing;

  // A search would hide the new folder, which has no entries yet
  function startFolder(parentId: string | null) {
    setSearchText("");
    if (parentId) {
      openFolders.reveal(parentId);
    }
    editing.openCreate(parentId);
  }

  return (
    <nav id="ws-contents" aria-label="Project contents" className="ws-sidebar">
      <SidebarRow
        id={project.id}
        label="the project"
        name={project.title}
        icon="book"
        className={activeEntryId ? "ws-project" : "ws-project is-active"}
        isOwner={isOwner}
        actions={[
          { label: "New folder", icon: "newFolder", onSelect: () => startFolder(null) },
          { label: "Rename", icon: "pencil", onSelect: () => editing.openRename(project.id) },
          { label: "Delete project", icon: "trash", onSelect: onDeleteProject, isDanger: true },
        ]}
        editing={editing}
        dragging={dragging}
        target={{ type: "project" }}
        validate={getProjectTitleError}
        onRename={editing.renameProject}
      >
        <Link
          id={`ws-${project.id}`}
          to={`/projects/${project.id}`}
          aria-current={activeEntryId ? undefined : "page"}
        >
          <Icon name="book" size={17} />
          <span className="ws-name" {...getTextAttributes(project.title)}>
            {project.title}
          </span>
        </Link>
      </SidebarRow>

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
                  onClick={openFolders.openAll}
                >
                  <Icon name="expandAll" />
                </button>
                <button
                  type="button"
                  className="ws-tool"
                  aria-label="Collapse all folders"
                  title="Collapse all folders"
                  onClick={openFolders.closeAll}
                >
                  <Icon name="collapseAll" />
                </button>
              </span>
            )}
          </div>
        </>
      )}

      {/* A short name, so focus landing here isn't read as every folder and entry inside */}
      <div id="ws-tree" className="ws-tree" tabIndex={-1} role="group" aria-label="Folders and entries">
        {isOwner && openForm?.type === "create" && openForm.parentId === null && (
          <div className="ws-branch">
            <NameForm
              label="Name of the new folder"
              icon="folder"
              validate={(name) =>
                validateFolderName(
                  name,
                  folders.filter((folder) => folder.parent_id === null),
                )
              }
              onSave={(name) => editing.createFolder(name, null)}
              onCancel={editing.cancelForm}
              onLeave={editing.closeForm}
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
              openFolders={openFolders}
              editing={editing}
              dragging={dragging}
              onCreateFolder={startFolder}
            />
          ))}

          {isUnfiledShown && (
            <li className="ws-branch">
              <DraggableRow
                className={isOwner ? "ws-row ws-unfiled" : "ws-row"}
                dragging={dragging}
                target={{ type: "unfiled" }}
                onWait={isUnfiledExpanded ? undefined : () => openFolders.reveal(null)}
              >
                <FolderToggle
                  name="Unfiled"
                  icon="page"
                  entryCount={tree.unfiled.length}
                  isExpanded={isUnfiledExpanded}
                  listId="ws-unfiled"
                  onToggle={() => openFolders.toggle(UNFILED)}
                />
              </DraggableRow>
              <ul id="ws-unfiled" hidden={!isUnfiledExpanded}>
                {tree.unfiled.map((entry) => (
                  <SidebarEntry
                    key={entry.id}
                    entry={entry}
                    siblings={tree.unfiled}
                    projectEntries={entries}
                    folders={folders}
                    isActive={entry.id === activeEntryId}
                    isOwner={isOwner}
                    isSearching={isSearching}
                    editing={editing}
                    dragging={dragging}
                  />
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
        <button type="button" className="ws-new-entry" onClick={() => editing.createEntry(null)}>
          <Icon name="plus" size={15} />
          New lore entry
        </button>
      )}
    </nav>
  );
}
