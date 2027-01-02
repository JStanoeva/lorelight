import { useCallback, useEffect, useRef, useState } from "react";
import { onCrash } from "../../../shared/utils/crashes.ts";
import { useViewerKey } from "../../auth/hooks/useViewerKey.ts";
import { constellationService } from "../services/constellationService.ts";
import type { SavedEntry } from "../services/constellationService.ts";

interface ConstellationResult {
  key: string | null;
  // Null before the first answer and after an error
  entries: SavedEntry[] | null;
  error: unknown;
}

const NOTHING_LOADED: ConstellationResult = { key: null, entries: null, error: null };

// Back from an entry shows the board at once and in the same place, and loads it again behind the page
let lastResult = NOTHING_LOADED;

// For a page that saves or takes out an entry itself: the board then has to be loaded first
export function forgetConstellation() {
  lastResult = NOTHING_LOADED;
}

onCrash(forgetConstellation);

function withoutEntries(result: ConstellationResult, entryIds: Set<string>): ConstellationResult {
  return { ...result, entries: result.entries?.filter(({ id }) => !entryIds.has(id)) ?? null };
}

function rememberWithoutEntries(entryIds: Set<string>) {
  lastResult = withoutEntries(lastResult, entryIds);
}

export function useConstellation(userId: string | undefined) {
  const viewerKey = useViewerKey();
  const requestKey = viewerKey && `${userId}|${viewerKey}`;
  const [result, setResult] = useState(lastResult.key === requestKey ? lastResult : NOTHING_LOADED);
  const [reloadCount, setReloadCount] = useState(0);
  // An answer that was on its way while an entry was taken out still has it
  const removedIdsRef = useRef(new Set<string>());

  useEffect(() => {
    if (!requestKey) {
      return;
    }

    let isStale = false;

    constellationService.getConstellation(userId).then(
      (entries) => {
        if (isStale) return;
        lastResult = withoutEntries({ key: requestKey, entries, error: null }, removedIdsRef.current);
        setResult(lastResult);
      },
      (error) => {
        if (isStale) return;
        // A board that's already there can still be used
        setResult((current) =>
          current.key === requestKey && current.entries ? current : { key: requestKey, entries: null, error },
        );
      },
    );

    return () => {
      isStale = true;
    };
  }, [userId, requestKey, reloadCount]);

  const refetch = useCallback(() => {
    setResult(NOTHING_LOADED);
    setReloadCount((count) => count + 1);
  }, []);

  // Once the database has confirmed it
  const removeEntry = useCallback((entryId: string) => {
    removedIdsRef.current.add(entryId);
    rememberWithoutEntries(removedIdsRef.current);
    setResult((current) => withoutEntries(current, removedIdsRef.current));
  }, []);

  // Derived, so the effect never calls setState synchronously
  const isLoading = !requestKey || result.key !== requestKey;

  return {
    entries: (!isLoading && result.entries) || [],
    error: isLoading ? null : result.error,
    isLoading,
    refetch,
    removeEntry,
  };
}
