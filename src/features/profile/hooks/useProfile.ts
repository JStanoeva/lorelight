import { useCallback, useEffect, useState } from "react";
import { appreciationService } from "../../appreciation/services/appreciationService.ts";
import type { AppreciatedEntry } from "../../appreciation/services/appreciationService.ts";
import { useViewerKey } from "../../auth/hooks/useViewerKey.ts";
import { constellationService } from "../../constellation/services/constellationService.ts";
import type { SavedEntry } from "../../constellation/services/constellationService.ts";
import { loreService } from "../../lore/services/loreService.ts";
import type { AuthorLoreEntry } from "../../lore/services/loreService.ts";
import { projectService } from "../../projects/services/projectService.ts";
import type { ProjectSummary } from "../../projects/services/projectService.ts";
import { waitForSave } from "../../../shared/utils/autosaver.ts";
import { onCrash } from "../../../shared/utils/crashes.ts";
import { getDraftKey } from "../../../shared/utils/editDraft.ts";
import { profileService } from "../services/profileService.ts";
import type { Profile } from "../services/profileService.ts";
import { onSavedProfile, pickNewest, showSavedProfile } from "../utils/savedProfile.ts";

// The keys are the tabs' values (ProfileCollection), so lists[tab.value] works
export interface ProfileLists {
  projects: ProjectSummary[];
  lore: AuthorLoreEntry[];
  constellation: SavedEntry[];
  appreciated: AppreciatedEntry[];
}

interface ProfileResult {
  key: string | null;
  // Null for an unknown creator
  profile: Profile | null;
  // Null before the first answer and after an error
  lists: ProfileLists | null;
  error: unknown;
}

const SAVE_WAIT_MS = 3000;
const NO_LISTS: ProfileLists = { projects: [], lore: [], constellation: [], appreciated: [] };
const NOTHING_LOADED: ProfileResult = { key: null, profile: null, lists: null, error: null };

// Back from an entry shows the profile at once and in the same place, and loads it again behind
// the page
let lastResult = NOTHING_LOADED;

onCrash(() => {
  lastResult = NOTHING_LOADED;
});

function withSaved(result: ProfileResult, saved: Profile): ProfileResult {
  return result.profile?.id === saved.id ? { ...result, profile: saved } : result;
}

// Also when its page was left right before the last words arrived
onSavedProfile((saved) => {
  lastResult = withSaved(lastResult, saved);
});

// Of the writer's own words some can still be on their way
async function loadWords(userId: string | undefined) {
  await waitForSave(getDraftKey(String(userId), "profile", ""), SAVE_WAIT_MS);
  const askedAt = performance.now();
  return { answer: await profileService.getProfileById(userId), askedAt };
}

async function loadProjects(userId: string | undefined) {
  // Of the writer's own projects one can still be on its way
  await waitForSave(getDraftKey(String(userId), "projects", ""), SAVE_WAIT_MS);
  return projectService.getProjectsByOwner(userId);
}

async function loadProfile(userId: string | undefined) {
  const [{ answer, askedAt }, projects, lore, constellation, appreciated] = await Promise.all([
    loadWords(userId),
    loadProjects(userId),
    loreService.getLoreByAuthor(userId),
    constellationService.getConstellation(userId),
    appreciationService.getAppreciatedLore(userId),
  ]);

  // Only now: while a list was still on its way, the profile can have been saved
  return { profile: pickNewest(answer, askedAt), lists: { projects, lore, constellation, appreciated } };
}

// Row Level Security gives the owner all of their projects and lore and visitors only the public
// ones, so the viewer is part of the request key.
export function useProfile(userId: string | undefined) {
  const viewerKey = useViewerKey();
  // No key while the session is still being read, so nothing loads for the wrong viewer
  const requestKey = viewerKey && `${userId}|${viewerKey}`;
  const [result, setResult] = useState(lastResult.key === requestKey ? lastResult : NOTHING_LOADED);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (!requestKey) {
      return;
    }

    let isStale = false;

    loadProfile(userId).then(
      (loaded) => {
        if (isStale) return;
        lastResult = { key: requestKey, ...loaded, error: null };
        // The header shows the same portrait
        if (loaded.profile?.id === viewerKey) showSavedProfile(loaded.profile);
        setResult(lastResult);
      },
      (error) => {
        if (isStale) return;
        // A profile that's already there can still be read
        setResult((current) =>
          current.key === requestKey && current.lists
            ? current
            : { key: requestKey, profile: null, lists: null, error },
        );
      },
    );

    return () => {
      isStale = true;
    };
  }, [userId, viewerKey, requestKey, reloadCount]);

  useEffect(() => onSavedProfile((saved) => setResult((current) => withSaved(current, saved))), []);

  const refetch = useCallback(() => {
    setResult(NOTHING_LOADED);
    setReloadCount((count) => count + 1);
  }, []);

  // Derived, so the effect never calls setState synchronously
  const isLoading = !requestKey || result.key !== requestKey;

  return {
    profile: isLoading ? null : result.profile,
    lists: (!isLoading && result.lists) || NO_LISTS,
    error: isLoading ? null : result.error,
    isLoading,
    refetch,
  };
}
