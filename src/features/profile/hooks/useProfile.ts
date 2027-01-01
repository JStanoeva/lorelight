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
import { getDraftKey } from "../../../shared/utils/editDraft.ts";
import { profileService } from "../services/profileService.ts";
import type { Profile } from "../services/profileService.ts";

// The keys are the tabs' values (ProfileCollection), so collections[tab.value] works
export interface ProfileLists {
  projects: ProjectSummary[];
  lore: AuthorLoreEntry[];
  constellation: SavedEntry[];
  appreciated: AppreciatedEntry[];
}

export type ProfileItem = ProjectSummary | AuthorLoreEntry | SavedEntry | AppreciatedEntry;

interface ProfileData extends ProfileLists {
  profile: Profile | null;
}

interface ProfileResult {
  key: string | null;
  data: ProfileData;
  error: unknown;
}

const SAVE_WAIT_MS = 3000;
const EMPTY_RESULT: ProfileData = { profile: null, projects: [], lore: [], constellation: [], appreciated: [] };

async function loadProjects(userId: string | undefined) {
  // Of the writer's own projects one can still be on its way
  await waitForSave(getDraftKey(String(userId), "projects", ""), SAVE_WAIT_MS);
  return projectService.getProjectsByOwner(userId);
}

// Row Level Security gives the owner all of their projects and lore and visitors only the public
// ones, so the viewer is part of the request key.
export function useProfile(userId: string | undefined) {
  const viewerKey = useViewerKey();
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<ProfileResult>({ key: null, data: EMPTY_RESULT, error: null });

  // A new key means a new request: another profile, viewer or refetch(). No key while the session
  // is still being read, so nothing loads for the wrong viewer.
  const requestKey = viewerKey && `${userId}|${viewerKey}|${reloadCount}`;

  useEffect(() => {
    if (!requestKey) {
      return;
    }

    let isStale = false;

    Promise.all([
      profileService.getProfileById(userId),
      loadProjects(userId),
      loreService.getLoreByAuthor(userId),
      constellationService.getConstellation(userId),
      appreciationService.getAppreciatedLore(userId),
    ]).then(
      ([profile, projects, lore, constellation, appreciated]) => {
        // A missing profile means "not found", whatever the other requests returned.
        const data = profile ? { profile, projects, lore, constellation, appreciated } : EMPTY_RESULT;
        if (!isStale) setResult({ key: requestKey, data, error: null });
      },
      (error) => {
        if (!isStale) setResult({ key: requestKey, data: EMPTY_RESULT, error });
      },
    );

    return () => {
      isStale = true;
    };
  }, [userId, requestKey]);

  const refetch = useCallback(() => setReloadCount((count) => count + 1), []);

  // Loading is derived, so the effect never calls setState synchronously.
  const isLoading = !requestKey || result.key !== requestKey;
  const data = isLoading ? EMPTY_RESULT : result.data;

  return {
    profile: data.profile,
    projects: data.projects,
    lore: data.lore,
    constellation: data.constellation,
    appreciated: data.appreciated,
    error: isLoading ? null : result.error,
    isLoading,
    refetch,
  };
}
