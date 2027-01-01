import { useMemo, useState } from "react";
import { Outlet, useParams } from "react-router";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import { useLoreEntry } from "../../lore/hooks/useLoreEntry.ts";
import { withCurrentNames } from "../../lore/utils/linkedLore.ts";
import { getShownEntry } from "../../lore/utils/shownEntry.ts";
import { useRetryFocus } from "../../profile/hooks/useRetryFocus.ts";
import { useViewChoice } from "../../../shared/hooks/useViewChoice.ts";
import type { EntryOrder } from "../constants/entryOrders.ts";
import { useProject } from "../hooks/useProject.ts";
import type { ProjectDragging } from "../hooks/useProjectDragging.ts";
import type { ProjectEditing } from "../hooks/useProjectEditing.ts";
import { isArranged, sortEntries, withNewerProject } from "../utils/projectContents.ts";
import ProjectWorkspace from "./ProjectWorkspace.tsx";

// What the pages inside the layout get from useOutletContext()
export interface WorkspaceContext {
  // areWordsMissing: only what the sidebar knows is there, and the words are still on their way
  entryState: ReturnType<typeof useLoreEntry> & { areWordsMissing: boolean };
  // Its entries stand in the chosen order
  projectState: ReturnType<typeof useProject>;
  order: EntryOrder;
  onOrderChange: (order: EntryOrder) => void;
  retryFocus: ReturnType<typeof useRetryFocus>;
  // Added by the workspace, for the owner
  dragging?: ProjectDragging;
  editing?: ProjectEditing;
  // Where the project's name stands in the breadcrumbs, while an entry of it is written
  projectSlot?: HTMLElement | null;
}

// Renders the sidebar once around Project and Lore Details, so it keeps its search, open folders
// and scroll, and the project isn't reloaded; the pages read the data with useOutletContext()
export default function ProjectWorkspaceLayout() {
  // A layout route also sees its child route's params: projectId or entryId
  const { projectId: routeProjectId, entryId } = useParams();
  const { user } = useAuth();
  // Ids typed into the URL may be uppercase, while the database returns them in lowercase
  const openEntryId = entryId?.toLowerCase();

  // On Project Details entryId is undefined, and the service answers without a request
  const loadedEntry = useLoreEntry(openEntryId);

  // Kept while the next entry loads (its project isn't known yet), so useProject keeps its data; set
  // during render, React's documented alternative to an effect
  const [projectId, setProjectId] = useState<string | null>(null);
  const currentProjectId = (routeProjectId ?? loadedEntry.entry?.project_id)?.toLowerCase();
  if (currentProjectId && currentProjectId !== projectId) {
    setProjectId(currentProjectId);
  }

  const loadedProject = useProject(projectId);
  // Made public or renamed in another tab: the sidebar follows the entry's newer answer
  const { answeredProject } = loadedEntry;
  const [followedProject, setFollowedProject] = useState(answeredProject);
  if (answeredProject !== followedProject) {
    setFollowedProject(answeredProject);
    if (answeredProject) loadedProject.updateData((data) => withNewerProject(data, answeredProject));
  }
  // Lore the writer has arranged opens that way, until the viewer chooses another order
  const [order, setOrder] = useViewChoice<EntryOrder>(
    `lore-order-${projectId}`,
    isArranged(loadedProject.entries)
      ? ["manual", "created", "name", "category"]
      : ["created", "name", "category", "manual"],
  );
  const projectState = { ...loadedProject, entries: sortEntries(loadedProject.entries, order) };
  const { project, entries, folders } = projectState;
  // useMemo: the editor follows each new entry object
  const { entry, areWordsMissing } = useMemo(
    () =>
      getShownEntry(openEntryId, loadedEntry.entry, loadedEntry.isRefreshing, {
        project: loadedProject.project,
        entries: loadedProject.entries,
      }),
    [openEntryId, loadedEntry.entry, loadedEntry.isRefreshing, loadedProject.project, loadedProject.entries],
  );
  const linkedLore = useMemo(
    () => withCurrentNames(loadedEntry.linkedLore, loadedProject.project, loadedProject.entries),
    [loadedEntry.linkedLore, loadedProject.project, loadedProject.entries],
  );
  const entryState = { ...loadedEntry, entry, linkedLore, areWordsMissing };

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
    if (entryState.error || entryState.linksError) {
      entryState.refetch();
    }
    if (projectState.error) {
      projectState.refetch();
    }
  }

  // Lives here, not in the pages: a page remounts when the sidebar appears around it, which would
  // forget that Try again was pressed
  const retryFocus = useRetryFocus(entryState.isRefreshing || projectState.isLoading, refetchFailed);

  const outletContext: WorkspaceContext = {
    entryState,
    projectState,
    order,
    onOrderChange: setOrder,
    retryFocus,
  };

  if (project && isWorkspaceShown) {
    return (
      // A new key per project: another one starts with its own open folders and no search
      <ProjectWorkspace
        key={project.id}
        project={project}
        folders={folders}
        entries={entries}
        order={order}
        isOwner={user?.id === project.owner_id}
        // openEntryId highlights the row while the entry is still loading
        activeEntryId={entry?.id ?? openEntryId}
        onOrderChange={setOrder}
        onProjectChange={projectState.updateData}
        onEntryChange={entryState.updateData}
        onEntryLinkRest={entryState.preload}
        outletContext={outletContext}
      />
    );
  }

  return (
    <section className="archive-page">
      <Outlet context={outletContext} />
    </section>
  );
}
