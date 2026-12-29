import { useCallback, useEffect, useState } from "react";
import { useViewerKey } from "../../auth/hooks/useViewerKey.ts";
import { loreService } from "../services/loreService.ts";
import type { LinkedLore, LoreDetails } from "../services/loreService.ts";
import { getEntryRows, getLinkedIds, withHiddenFields } from "../utils/loreBody.ts";

interface LoadedEntry {
  data: LoreDetails | null;
  // The entries it links to
  linkedLore: LinkedLore[];
  linksError: unknown;
}

interface LoreEntryResult extends LoadedEntry {
  key: string | null;
  error: unknown;
}

const NOTHING_LOADED: LoadedEntry = { data: null, linkedLore: [], linksError: null };

// The links come together with the entry, so no name turns into a link while somebody reads.
// Without them the entry can still be read: they're shown as plain names.
async function loadEntry(entryId: string | undefined): Promise<LoadedEntry> {
  const data = await loreService.getLoreById(entryId);
  const linkedIds = data ? getLinkedIds(getEntryRows(withHiddenFields(data))) : [];
  if (linkedIds.length === 0) {
    return { ...NOTHING_LOADED, data };
  }

  try {
    return { data, linkedLore: await loreService.getLinkedLore(linkedIds), linksError: null };
  } catch (linksError) {
    return { data, linkedLore: [], linksError };
  }
}

export function useLoreEntry(entryId: string | undefined) {
  const viewerKey = useViewerKey();
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<LoreEntryResult>({ ...NOTHING_LOADED, key: null, error: null });

  // No key while the session is still being read, so nothing loads for the wrong viewer
  const requestKey = viewerKey && `${entryId}|${viewerKey}|${reloadCount}`;

  useEffect(() => {
    if (!requestKey) {
      return;
    }

    let isStale = false;

    loadEntry(entryId).then(
      (loaded) => {
        if (!isStale) setResult({ ...loaded, key: requestKey, error: null });
      },
      (error) => {
        if (!isStale) setResult({ ...NOTHING_LOADED, key: requestKey, error });
      },
    );

    return () => {
      isStale = true;
    };
  }, [entryId, requestKey]);

  const refetch = useCallback(() => setReloadCount((count) => count + 1), []);

  // After a save: what's on the page stays there until the saved entry has arrived
  const reload = useCallback(async () => {
    try {
      const loaded = await loadEntry(entryId);
      setResult((current) => (current.key === requestKey ? { ...loaded, key: requestKey, error: null } : current));
    } catch {
      // It is saved, so the page may not show the old words: it loads, or says why it can't
      refetch();
    }
  }, [entryId, requestKey, refetch]);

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
    linkedLore: result.linkedLore,
    linksError: isLoading ? null : result.linksError,
    error: isLoading ? null : result.error,
    isLoading,
    refetch,
    reload,
    updateData,
  };
}
