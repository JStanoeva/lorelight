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

export function useProject(projectId: string | null | undefined) {
  const viewerKey = useViewerKey();
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<ProjectResult>({ key: null, data: EMPTY_RESULT, error: null });

  // A new key means a new request; no key while the session is still being read
  const requestKey = viewerKey && `${projectId}|${viewerKey}|${reloadCount}`;

  useEffect(() => {
    if (!requestKey) {
      return;
    }

    let isStale = false;

    Promise.all([
      projectService.getProjectById(projectId),
      loreService.getLoreByProject(projectId),
      folderService.getFoldersByProject(projectId),
    ]).then(
      ([project, entries, folders]) => {
        // A missing or hidden project means "not found", whatever the other requests returned
        const data = project ? { project, entries, folders } : EMPTY_RESULT;
        if (!isStale) setResult({ key: requestKey, data, error: null });
      },
      (error) => {
        if (!isStale) setResult({ key: requestKey, data: EMPTY_RESULT, error });
      },
    );

    return () => {
      isStale = true;
    };
  }, [projectId, requestKey]);

  const refetch = useCallback(() => setReloadCount((count) => count + 1), []);

  // Applies a just-saved change without reloading, only for the current key, so a save that
  // finishes after the viewer or project changed can't touch the newly loaded data
  const updateData = useCallback(
    (updater: (data: ProjectData) => ProjectData) =>
      setResult((current) => (current.key === requestKey ? { ...current, data: updater(current.data) } : current)),
    [requestKey],
  );

  // Loading is derived, so the effect never calls setState synchronously.
  const isLoading = !requestKey || result.key !== requestKey;
  const data = isLoading ? EMPTY_RESULT : result.data;

  return {
    project: data.project,
    entries: data.entries,
    folders: data.folders,
    error: isLoading ? null : result.error,
    isLoading,
    refetch,
    updateData,
  };
}
