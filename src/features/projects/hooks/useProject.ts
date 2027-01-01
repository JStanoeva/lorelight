import { useCallback, useEffect, useState } from "react";
import { useViewerKey } from "../../auth/hooks/useViewerKey.ts";
import { loreService } from "../../lore/services/loreService.ts";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import { folderService } from "../services/folderService.ts";
import type { LoreFolder } from "../services/folderService.ts";
import { projectService } from "../services/projectService.ts";
import type { ProjectDetails } from "../services/projectService.ts";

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

async function loadProject(projectId: string | null | undefined): Promise<ProjectData> {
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
    if (!requestKey || isLoaded) {
      return;
    }

    let isStale = false;

    loadProject(projectId).then(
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
  }, [projectId, requestKey, isLoaded]);

  // Then the page can change to it without a loading screen. If it fails, it's loaded as usual.
  async function preload(id: string) {
    try {
      setPreloaded({ key: getKey(id), data: await loadProject(id), error: null });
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
    preload,
    updateData,
  };
}
