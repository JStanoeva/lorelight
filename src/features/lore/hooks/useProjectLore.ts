import { useEffect, useState } from "react";
import { loreService } from "../services/loreService.ts";
import type { ProjectLoreEntry } from "../services/loreService.ts";

const NO_ENTRIES: ProjectLoreEntry[] = [];

// The entries of another project than the open one. Empty while they load, and when they can't.
export function useProjectLore(projectId: string | null) {
  const [result, setResult] = useState<{ projectId: string | null; entries: ProjectLoreEntry[] }>({
    projectId: null,
    entries: NO_ENTRIES,
  });

  useEffect(() => {
    if (!projectId) {
      return;
    }

    let isStale = false;

    loreService.getLoreByProject(projectId).then(
      (entries) => {
        if (!isStale) setResult({ projectId, entries });
      },
      () => {
        if (!isStale) setResult({ projectId, entries: NO_ENTRIES });
      },
    );

    return () => {
      isStale = true;
    };
  }, [projectId]);

  return result.projectId === projectId ? result.entries : NO_ENTRIES;
}
