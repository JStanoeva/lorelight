import { useCallback, useEffect, useState } from "react";
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue.ts";
import { onCrash } from "../../../shared/utils/crashes.ts";
import { useViewerKey } from "../../auth/hooks/useViewerKey.ts";
import { loreService } from "../services/loreService.ts";
import type { PublicLoreEntry } from "../services/loreService.ts";
import type { CatalogFilters } from "../utils/catalogFilters.ts";

interface LoreListResult {
  key: string | null;
  // Null before the first answer and after an error
  entries: PublicLoreEntry[] | null;
  error: unknown;
}

const SEARCH_DELAY_MS = 300;
const NOTHING_LOADED: LoreListResult = { key: null, entries: null, error: null };

// Back from an entry shows its list at once and in the same place, and loads it again behind the page
let lastResult = NOTHING_LOADED;

onCrash(() => {
  lastResult = NOTHING_LOADED;
});

// `entries` stay those of the filters before while isLoading, so the page doesn't jump
export function useLoreList({ q, category, sort }: CatalogFilters, limit: number) {
  const viewerKey = useViewerKey();
  const search = q.trim();
  const debouncedSearch = useDebouncedValue(search, SEARCH_DELAY_MS);
  // Emptying the search doesn't wait
  const isTyping = search !== "" && search !== debouncedSearch;

  // The viewer, because the list marks what they have appreciated. The search comes last: nothing
  // before it contains "|", so two lists never share a key.
  const requestKey = viewerKey && !isTyping ? `${viewerKey}|${category}|${sort}|${limit}|${search}` : null;

  const [result, setResult] = useState(lastResult.key === requestKey ? lastResult : NOTHING_LOADED);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (!viewerKey || !requestKey) {
      return;
    }

    let isStale = false;
    const viewerId = viewerKey === "guest" ? null : viewerKey;

    loreService.getPublicLore({ q: search, category, sort }, limit, viewerId).then(
      (entries) => {
        if (isStale) return;
        lastResult = { key: requestKey, entries, error: null };
        setResult(lastResult);
      },
      (error) => {
        if (isStale) return;
        // A list that's already there can still be read
        setResult((current) =>
          current.key === requestKey && current.entries ? current : { key: requestKey, entries: null, error },
        );
      },
    );

    return () => {
      isStale = true;
    };
  }, [search, category, sort, limit, viewerKey, requestKey, reloadCount]);

  const refetch = useCallback(() => {
    setResult(NOTHING_LOADED);
    setReloadCount((count) => count + 1);
  }, []);

  // Derived, so the effect never calls setState synchronously
  const isLoading = !requestKey || result.key !== requestKey;

  return { entries: result.entries, error: isLoading ? null : result.error, isLoading, refetch };
}
