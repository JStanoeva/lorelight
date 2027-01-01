import { useCallback, useEffect, useRef, useState } from "react";
import { waitForSave } from "../../../shared/utils/autosaver.ts";
import { getDraftKey } from "../../../shared/utils/editDraft.ts";
import { useViewerKey } from "../../auth/hooks/useViewerKey.ts";
import { loreService } from "../services/loreService.ts";
import type { LinkedLore, LoreDetails } from "../services/loreService.ts";
import { getEntryRows, getLinkedIds, withHiddenFields } from "../utils/loreBody.ts";
import { isNewer } from "../utils/shownEntry.ts";

interface LoadedEntry {
  // Null when it doesn't exist, or the viewer may not see it
  data: LoreDetails | null;
  // The entries it links to
  linkedLore: LinkedLore[];
  linksError: unknown;
}

type RememberedEntries = Record<string, (LoadedEntry & { error: unknown }) | undefined>;

const NOTHING_LOADED: LoadedEntry = { data: null, linkedLore: [], linksError: null };
const RETURN_PAUSE_MS = 5000;
const SAVE_WAIT_MS = 5000;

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

// Its writer can come back before the last words have arrived
async function loadSavedEntry(entryId: string | undefined, viewerKey: string) {
  const saveKey = getDraftKey(viewerKey, "lore", String(entryId));
  const isSaved = await waitForSave(saveKey, SAVE_WAIT_MS);
  const loaded = await loadEntry(entryId);
  // They can have arrived while it was loading
  return !isSaved && (await waitForSave(saveKey, 0)) ? loadEntry(entryId) : loaded;
}

function withAnswer(remembered: RememberedEntries, key: string, loaded: LoadedEntry): RememberedEntries {
  const known = remembered[key]?.data;
  // Asked before a save and answered after it: the saved words stay
  const isTooLate = known && loaded.data && isNewer(known, loaded.data);
  return isTooLate ? remembered : { ...remembered, [key]: { ...loaded, error: null } };
}

// Remembers the entries it has loaded: one that's opened again is there at once, and is loaded
// again behind the page (isRefreshing)
export function useLoreEntry(entryId: string | undefined) {
  const viewerKey = useViewerKey();
  const [remembered, setRemembered] = useState<RememberedEntries>({});
  // Every visit and every Try again is a new request
  const [visit, setVisit] = useState({ entryId, viewerKey, count: 0 });
  const [answeredKey, setAnsweredKey] = useState<string | null>(null);
  // As the newest answer knows it: somebody can have made it public in another tab
  const [answeredProject, setAnsweredProject] = useState<LoreDetails["project"] | null>(null);
  const preloadingRef = useRef(new Set<string>());

  if (visit.entryId !== entryId || visit.viewerKey !== viewerKey) {
    setVisit({ entryId, viewerKey, count: visit.count + 1 });
    // After a logout nothing private stays behind
    if (visit.viewerKey !== viewerKey) {
      setRemembered({});
    }
  }

  // No key while the session is still being read, so nothing loads for the wrong viewer
  const entryKey = viewerKey && `${entryId}|${viewerKey}`;
  const requestKey = entryKey && `${entryKey}|${visit.count}`;

  useEffect(() => {
    if (!viewerKey || !entryKey || !requestKey) {
      return;
    }

    let isStale = false;

    loadSavedEntry(entryId, viewerKey).then(
      (loaded) => {
        if (isStale) return;
        setRemembered((current) => withAnswer(current, entryKey, loaded));
        setAnsweredProject(loaded.data?.project ?? null);
        setAnsweredKey(requestKey);
      },
      (error) => {
        if (isStale) return;
        // Words that are already there can still be read
        setRemembered((current) =>
          current[entryKey]?.data ? current : { ...current, [entryKey]: { ...NOTHING_LOADED, error } },
        );
        setAnsweredKey(requestKey);
      },
    );

    return () => {
      isStale = true;
    };
  }, [entryId, viewerKey, entryKey, requestKey]);

  // Not when another entry has been opened in the meantime
  const refetch = useCallback(
    () => setVisit((current) => (current.entryId === entryId ? { ...current, count: current.count + 1 } : current)),
    [entryId],
  );

  // Asks again behind the page, and says nothing when it fails or the entry is gone
  const refresh = useCallback(async () => {
    if (!entryKey) {
      return;
    }

    try {
      const loaded = await loadEntry(entryId);
      if (loaded.data) {
        setRemembered((current) => withAnswer(current, entryKey, loaded));
        setAnsweredProject(loaded.data.project);
      }
    } catch {
      // What's on the page can still be read
    }
  }, [entryId, entryKey]);

  // Its writer may have changed it in another tab, or on another device
  const isOwn = Boolean(entryKey && remembered[entryKey]?.data?.author_id === viewerKey);
  const askedAtRef = useRef(0);
  useEffect(() => {
    if (!isOwn) {
      return;
    }

    function handleReturn() {
      if (!document.hidden && Date.now() - askedAtRef.current > RETURN_PAUSE_MS) {
        askedAtRef.current = Date.now();
        void refresh();
      }
    }

    window.addEventListener("focus", handleReturn);
    document.addEventListener("visibilitychange", handleReturn);
    return () => {
      window.removeEventListener("focus", handleReturn);
      document.removeEventListener("visibilitychange", handleReturn);
    };
  }, [isOwn, refresh]);

  // Saved on its page, which may have been left in the meantime
  const remember = useCallback(
    (data: LoreDetails, linkedLore: LinkedLore[]) => {
      const loaded = { data, linkedLore, linksError: null };
      setRemembered((current) => withAnswer(current, `${data.id}|${viewerKey}`, loaded));
    },
    [viewerKey],
  );

  // Only fills a gap, and says nothing when it fails: opening the entry asks again
  const preload = useCallback(
    (id: string) => {
      const key = `${id}|${viewerKey}`;
      if (!viewerKey || id === entryId || remembered[key] || preloadingRef.current.has(key)) {
        return;
      }

      preloadingRef.current.add(key);
      loadSavedEntry(id, viewerKey)
        .then((loaded) => setRemembered((current) => (current[key] ? current : withAnswer(current, key, loaded))))
        .catch(() => {})
        .finally(() => preloadingRef.current.delete(key));
    },
    [entryId, viewerKey, remembered],
  );

  // Updates the loaded entry without reloading (e.g. its appreciation count). An entry that wasn't
  // found stays not found.
  const updateData = useCallback(
    (updater: (entry: LoreDetails) => LoreDetails) =>
      setRemembered((current) => {
        const known = entryKey ? current[entryKey] : undefined;
        return entryKey && known?.data ? { ...current, [entryKey]: { ...known, data: updater(known.data) } } : current;
      }),
    [entryKey],
  );

  // Derived, so the effect never calls setState synchronously
  const isRefreshing = !requestKey || answeredKey !== requestKey;
  const known = (entryKey && remembered[entryKey]) || { ...NOTHING_LOADED, error: null };

  return {
    entry: known.data,
    linkedLore: known.linkedLore,
    answeredProject,
    linksError: isRefreshing ? null : known.linksError,
    error: isRefreshing ? null : known.error,
    isRefreshing,
    refetch,
    refresh,
    remember,
    preload,
    updateData,
  };
}
