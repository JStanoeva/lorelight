import { useCallback, useEffect, useState } from "react";
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue.ts";
import { loreService } from "../services/loreService.ts";
import type { LinkedLore } from "../services/loreService.ts";

interface LinkableResult {
  key: string | null;
  lore: LinkedLore[];
  error: unknown;
}

const NOTHING: LinkableResult = { key: null, lore: [], error: null };
const SEARCH_DELAY_MS = 300;

// What a writer can link to: all their own lore at once, and other people's public lore by its
// title, once they search for something
export function useLinkableLore(authorId: string, searchText: string) {
  const term = useDebouncedValue(searchText.trim(), SEARCH_DELAY_MS);
  const [reloadCount, setReloadCount] = useState(0);
  const [own, setOwn] = useState(NOTHING);
  const [found, setFound] = useState(NOTHING);

  const ownKey = `${authorId}|${reloadCount}`;
  const foundKey = `${authorId}|${term}`;

  useEffect(() => {
    let isStale = false;

    loreService.getOwnLinkableLore(authorId).then(
      (lore) => {
        if (!isStale) setOwn({ key: ownKey, lore, error: null });
      },
      (error) => {
        if (!isStale) setOwn({ key: ownKey, lore: [], error });
      },
    );

    return () => {
      isStale = true;
    };
  }, [authorId, ownKey]);

  useEffect(() => {
    let isStale = false;

    // Without an answer, the writer's own lore can still be chosen
    loreService.findLinkableLore(authorId, term).then(
      (lore) => {
        if (!isStale) setFound({ key: foundKey, lore, error: null });
      },
      (error) => {
        if (!isStale) setFound({ key: foundKey, lore: [], error });
      },
    );

    return () => {
      isStale = true;
    };
  }, [authorId, term, foundKey]);

  const refetch = useCallback(() => setReloadCount((count) => count + 1), []);

  const isLoading = own.key !== ownKey;

  return {
    ownLore: isLoading ? [] : own.lore,
    otherLore: term === searchText.trim() ? found.lore : [],
    error: isLoading ? null : own.error,
    isLoading,
    isSearching: term !== searchText.trim() || found.key !== foundKey,
    refetch,
  };
}
