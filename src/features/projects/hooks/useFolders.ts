import { useCallback, useEffect, useState } from "react";
import { useViewerKey } from "../../auth/hooks/useViewerKey.ts";
import { folderService } from "../services/folderService.ts";
import type { LoreFolder } from "../services/folderService.ts";

interface FoldersResult {
  key: string | null;
  data: LoreFolder[];
  error: unknown;
}

export function useFolders(projectId: string) {
  const viewerKey = useViewerKey();
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<FoldersResult>({ key: null, data: [], error: null });

  // A new key means a new request; no key while the session is still being read
  const requestKey = viewerKey && `${projectId}|${viewerKey}|${reloadCount}`;

  useEffect(() => {
    if (!requestKey) {
      return;
    }

    let isStale = false;

    folderService.getFoldersByProject(projectId).then(
      (data) => {
        if (!isStale) setResult({ key: requestKey, data, error: null });
      },
      (error) => {
        if (!isStale) setResult({ key: requestKey, data: [], error });
      },
    );

    return () => {
      isStale = true;
    };
  }, [projectId, requestKey]);

  const refetch = useCallback(() => setReloadCount((count) => count + 1), []);

  // Loading is derived, so the effect never calls setState synchronously.
  const isLoading = !requestKey || result.key !== requestKey;

  return {
    folders: isLoading ? [] : result.data,
    error: isLoading ? null : result.error,
    isLoading,
    refetch,
  };
}
