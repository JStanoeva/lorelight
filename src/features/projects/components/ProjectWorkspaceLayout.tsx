import { useState } from "react";
import { Outlet, useParams } from "react-router";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import { useLoreEntry } from "../../lore/hooks/useLoreEntry.ts";
import { useRetryFocus } from "../../profile/hooks/useRetryFocus.ts";
import { useProject } from "../hooks/useProject.ts";
import type { LoreFolder } from "../services/folderService.ts";
import { withoutFolder, withSavedFolder } from "../utils/projectContents.ts";
import ProjectWorkspace from "./ProjectWorkspace.tsx";

// What the pages inside the layout get from useOutletContext()
export interface WorkspaceContext {
  entryState: ReturnType<typeof useLoreEntry>;
  projectState: ReturnType<typeof useProject>;
  retryFocus: ReturnType<typeof useRetryFocus>;
}

// Renders the sidebar once around Project and Lore Details, so it keeps its filter, open folders
// and scroll, and the project isn't reloaded; the pages read the data with useOutletContext()
export default function ProjectWorkspaceLayout() {
  // A layout route also sees its child route's params: projectId or entryId
  const { projectId: routeProjectId, entryId } = useParams();
  const { user } = useAuth();
  // Ids typed into the URL may be uppercase, while the database returns them in lowercase
  const openEntryId = entryId?.toLowerCase();

  // On Project Details entryId is undefined, and the service answers without a request
  const entryState = useLoreEntry(entryId);
  const { entry } = entryState;

  // Kept while the next entry loads (entry is null), so useProject keeps its data; set during
  // render, React's documented alternative to an effect
  const [projectId, setProjectId] = useState<string | null>(null);
  const currentProjectId = (routeProjectId ?? entry?.project_id)?.toLowerCase();
  if (currentProjectId && currentProjectId !== projectId) {
    setProjectId(currentProjectId);
  }

  const projectState = useProject(projectId);
  const { project, entries, folders, updateData } = projectState;

  // The project stays loaded between these pages, and so would its error: opening another page
  // tries again once
  const pageId = routeProjectId ?? entryId;
  const [lastPageId, setLastPageId] = useState(pageId);
  if (pageId !== lastPageId) {
    setLastPageId(pageId);
    if (projectState.error) {
      projectState.refetch();
    }
  }

  function handleFolderSaved(savedFolder: LoreFolder) {
    updateData((data) => withSavedFolder(data, savedFolder));
  }

  function handleFolderDeleted(folderId: string) {
    updateData((data) => withoutFolder(data, folderId));
  }

  // While an entry loads (or fails), keep the previous project's sidebar only if it lists it
  let isWorkspaceShown = false;
  if (project) {
    if (routeProjectId) {
      isWorkspaceShown = true;
    } else if (entry) {
      isWorkspaceShown = entry.project_id === project.id;
    } else {
      isWorkspaceShown = entries.some((item) => item.id === openEntryId);
    }
  }

  // Offline, both can fail: one Try again reloads whatever did
  function refetchFailed() {
    if (entryState.error) {
      entryState.refetch();
    }
    if (projectState.error) {
      projectState.refetch();
    }
  }

  // Lives here, not in the pages: a page remounts when the sidebar appears around it, which would
  // forget that Try again was pressed
  const retryFocus = useRetryFocus(entryState.isLoading || projectState.isLoading, refetchFailed);

  const outletContext: WorkspaceContext = { entryState, projectState, retryFocus };

  if (project && isWorkspaceShown) {
    return (
      <ProjectWorkspace
        project={project}
        folders={folders}
        entries={entries}
        isOwner={user?.id === project.owner_id}
        // openEntryId highlights the row while the entry is still loading
        activeEntryId={entry?.id ?? openEntryId}
        onFolderSaved={handleFolderSaved}
        onFolderDeleted={handleFolderDeleted}
      >
        <Outlet context={outletContext} />
      </ProjectWorkspace>
    );
  }

  return (
    <section className="page">
      <Outlet context={outletContext} />
    </section>
  );
}
