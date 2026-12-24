import { useCallback, useEffect, useState } from "react";
import { useViewerKey } from "../../auth/hooks/useViewerKey.ts";
import { loreService } from "../services/loreService.ts";
import type { LoreDetails } from "../services/loreService.ts";

interface LoreEntryResult {
  key: string | null;
  data: LoreDetails | null;
  error: unknown;
}

export function useLoreEntry(entryId: string | undefined) {
  const viewerKey = useViewerKey();
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<LoreEntryResult>({ key: null, data: null, error: null });

  // No key while the session is still being read, so nothing loads for the wrong viewer
  const requestKey = viewerKey && `${entryId}|${viewerKey}|${reloadCount}`;

  useEffect(() => {
    if (!requestKey) {
      return;
    }

    let isStale = false;

    loreService.getLoreById(entryId).then(
      (data) => {
        if (!isStale) setResult({ key: requestKey, data, error: null });
      },
      (error) => {
        if (!isStale) setResult({ key: requestKey, data: null, error });
      },
    );

    return () => {
      isStale = true;
    };
  }, [entryId, requestKey]);

  const refetch = useCallback(() => setReloadCount((count) => count + 1), []);

  // Updates the loaded entry without reloading (e.g. its appreciation count). Only this request
  // key's data changes, and an entry that wasn't found stays not found.
  const updateData = useCallback(
    (updater: (entry: LoreDetails) => LoreDetails) =>
      setResult((current) =>
        current.key === requestKey && current.data ? { ...current, data: updater(current.data) } : current,
      ),
    [requestKey],
  );

  // Loading is derived, so the effect never calls setState synchronously.
  const isLoading = !requestKey || result.key !== requestKey;

  return {
    entry: isLoading ? null : result.data,
    error: isLoading ? null : result.error,
    isLoading,
    refetch,
    updateData,
  };
}
