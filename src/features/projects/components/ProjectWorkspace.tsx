import { useState } from "react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import Breadcrumbs from "../../../shared/components/Breadcrumbs.tsx";
import type { Crumb } from "../../../shared/components/Breadcrumbs.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import { useViewChoice } from "../../../shared/hooks/useViewChoice.ts";
import type { EntryOrder } from "../constants/entryOrders.ts";
import type { LoreFolder } from "../services/folderService.ts";
import type { ProjectDetails } from "../services/projectService.ts";
import DeleteProjectDialog from "./DeleteProjectDialog.tsx";
import ProjectSidebar from "./ProjectSidebar.tsx";
import "../styles/workspace.css";

interface ProjectWorkspaceProps {
  project: ProjectDetails;
  folders: LoreFolder[];
  entries: ProjectLoreEntry[];
  order: EntryOrder;
  isOwner: boolean;
  activeEntryId?: string;
  onOrderChange: (order: EntryOrder) => void;
  onFolderSaved: (folder: LoreFolder) => void;
  onFolderDeleted: (folderId: string) => void;
  children: ReactNode;
}

// The sidebar stands beside the page and can be put away. On a narrow window it folds out under
// "Project contents" instead. CSS hides it, so its search and open folders are kept.
export default function ProjectWorkspace({
  project,
  folders,
  entries,
  order,
  isOwner,
  activeEntryId,
  onOrderChange,
  onFolderSaved,
  onFolderDeleted,
  children,
}: ProjectWorkspaceProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [sidebar, setSidebar] = useViewChoice("sidebar", ["open", "closed"]);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  // The contents are open only on the page they were opened on, so a followed link closes them.
  // Reset during render (no effect needed), so coming back to that page doesn't open them again.
  const [openedOnPath, setOpenedOnPath] = useState<string | null>(null);
  if (openedOnPath !== null && openedOnPath !== pathname) {
    setOpenedOnPath(null);
  }
  const isContentsOpen = openedOnPath === pathname;

  const isSidebarOpen = sidebar === "open";
  const switchLabel = isSidebarOpen ? "Close sidebar" : "Open sidebar";

  const activeEntry = entries.find((entry) => entry.id === activeEntryId);
  const crumbs: Crumb[] = [
    isOwner
      ? { label: "Projects", to: "/projects" }
      : { label: project.owner?.display_name ?? "Unknown creator", to: `/profile/${project.owner_id}` },
    { label: project.title, to: activeEntryId ? `/projects/${project.id}` : undefined },
  ];
  if (activeEntry) {
    crumbs.push({ label: activeEntry.title });
  }

  const className = ["archive-page ws", !isSidebarOpen && "is-closed", isContentsOpen && "is-contents-open"]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={className}>
      <div className="ws-top">
        <button
          type="button"
          className="ws-switch"
          aria-label={switchLabel}
          title={switchLabel}
          onClick={() => setSidebar(isSidebarOpen ? "closed" : "open")}
        >
          <Icon name={isSidebarOpen ? "closeSidebar" : "openSidebar"} size={18} />
        </button>
        <Breadcrumbs crumbs={crumbs} />
      </div>

      <button
        type="button"
        className="ws-contents-button"
        aria-expanded={isContentsOpen}
        aria-controls="ws-contents"
        onClick={() => setOpenedOnPath(isContentsOpen ? null : pathname)}
      >
        <Icon name={isContentsOpen ? "closeSidebar" : "openSidebar"} size={18} />
        Project contents
        <Icon name="chevronDown" size={15} className="ws-contents-chevron" />
      </button>

      <div className="ws-body">
        {/* A new key per project: another project starts with its own folders and no search */}
        <ProjectSidebar
          key={project.id}
          project={project}
          folders={folders}
          entries={entries}
          order={order}
          isOwner={isOwner}
          activeEntryId={activeEntryId}
          onOrderChange={onOrderChange}
          onFolderSaved={onFolderSaved}
          onFolderDeleted={onFolderDeleted}
          onDeleteProject={() => setIsDeleteOpen(true)}
        />

        <div className="ws-main">{children}</div>
      </div>

      {/* isOwner too, so it disappears if the user logs out (e.g. in another tab) */}
      {isOwner && isDeleteOpen && (
        <DeleteProjectDialog
          project={project}
          entryCount={entries.length}
          onCancel={() => setIsDeleteOpen(false)}
          onDeleted={() => navigate("/projects")}
        />
      )}
    </div>
  );
}
