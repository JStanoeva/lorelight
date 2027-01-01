import { useCallback, useEffect, useState } from "react";
import { useViewerKey } from "../../auth/hooks/useViewerKey.ts";
import { loreService } from "../../lore/services/loreService.ts";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import { waitForSave } from "../../../shared/utils/autosaver.ts";
import { getDraftKey } from "../../../shared/utils/editDraft.ts";
import { folderService } from "../services/folderService.ts";
import type { LoreFolder } from "../services/folderService.ts";
import { projectService } from "../services/projectService.ts";
import type { ProjectDetails } from "../services/projectService.ts";
import { withSavedProject } from "../utils/projectContents.ts";

export interface ProjectData {
  project: ProjectDetails | null;
  entries: ProjectLoreEntry[];
  folders: LoreFolder[];
}

interface ProjectResult {
  key: string | null;
  data: ProjectData;
  error: unknown;
}

const EMPTY_RESULT: ProjectData = { project: null, entries: [], folders: [] };
const SAVE_WAIT_MS = 5000;

// Its writer can come back before the last words have arrived
async function loadProject(projectId: string | null | undefined, viewerKey: string): Promise<ProjectData> {
  await waitForSave(getDraftKey(viewerKey, "projects", String(projectId)), SAVE_WAIT_MS);
  const [project, entries, folders] = await Promise.all([
    projectService.getProjectById(projectId),
    loreService.getLoreByProject(projectId),
    folderService.getFoldersByProject(projectId),
  ]);
  // A missing or hidden project means "not found", whatever the other requests returned
  return project ? { project, entries, folders } : EMPTY_RESULT;
}

export function useProject(projectId: string | null | undefined) {
  const viewerKey = useViewerKey();
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<ProjectResult>({ key: null, data: EMPTY_RESULT, error: null });

  // The project an entry is just moving to
  const [preloaded, setPreloaded] = useState<ProjectResult | null>(null);

  // A new key means a new request; no key while the session is still being read
  const getKey = (id: string | null | undefined) => `${id}|${viewerKey}|${reloadCount}`;
  const requestKey = viewerKey && getKey(projectId);
  const [lastKey, setLastKey] = useState(requestKey);
  if (requestKey !== lastKey) {
    setLastKey(requestKey);
    setPreloaded(null);
    if (preloaded?.key === requestKey) setResult(preloaded);
  }
  const isLoaded = Boolean(requestKey) && result.key === requestKey;

  useEffect(() => {
    if (!viewerKey || !requestKey || isLoaded) {
      return;
    }

    let isStale = false;

    loadProject(projectId, viewerKey).then(
      (data) => {
        if (!isStale) setResult({ key: requestKey, data, error: null });
      },
      (error) => {
        if (!isStale) setResult({ key: requestKey, data: EMPTY_RESULT, error });
      },
    );

    return () => {
      isStale = true;
    };
  }, [projectId, viewerKey, requestKey, isLoaded]);

  // Then the page can change to it without a loading screen. If it fails, it's loaded as usual.
  async function preload(id: string) {
    try {
      setPreloaded({ key: getKey(id), data: await loadProject(id, String(viewerKey)), error: null });
    } catch {
      setPreloaded(null);
    }
  }

  const refetch = useCallback(() => setReloadCount((count) => count + 1), []);

  // Applies a just-saved change without reloading, only for the current key, so a save that
  // finishes after the viewer or project changed can't touch the newly loaded data
  const updateData = useCallback(
    (updater: (data: ProjectData) => ProjectData) =>
      setResult((current) => (current.key === requestKey ? { ...current, data: updater(current.data) } : current)),
    [requestKey],
  );

  // Asks again behind the page, and says nothing when it fails or the project is gone
  const refresh = useCallback(async () => {
    try {
      const project = await projectService.getProjectById(projectId);
      if (project) updateData((data) => withSavedProject(data, project));
    } catch {
      // What's on the page can still be read
    }
  }, [projectId, updateData]);

  // Loading is derived, so the effect never calls setState synchronously.
  const isLoading = !isLoaded;
  const data = isLoading ? EMPTY_RESULT : result.data;

  return {
    project: data.project,
    entries: data.entries,
    folders: data.folders,
    error: isLoading ? null : result.error,
    isLoading,
    refetch,
    refresh,
    preload,
    updateData,
  };
}
