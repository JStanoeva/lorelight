import { useState } from "react";
import { loreService } from "../services/loreService.ts";
import type { LoreDetails, ProjectLoreEntry } from "../services/loreService.ts";
import { hasSameWords, withNewVersion } from "../utils/loreChanges.ts";
import type { LorePayload } from "../utils/loreChanges.ts";
import { getLoreSaveErrorMessage, isNewerVersionError } from "../utils/loreValidation.ts";

interface SaveResult {
  // Null when the entry is gone
  saved?: ProjectLoreEntry | null;
  // Somebody saved other words in the meantime, often the writer in another tab
  newer?: LoreDetails;
}

// `base`: the version these changes were written over
async function send(changes: LorePayload, base: LoreDetails): Promise<SaveResult> {
  try {
    return { saved: await loreService.updateLore(base.id, withNewVersion(changes, base.updated_at)) };
  } catch (error) {
    if (!isNewerVersionError(error)) {
      throw error;
    }

    const latest = await loreService.getLoreById(base.id);
    if (!latest || !hasSameWords(latest, base)) {
      return latest ? { newer: latest } : { saved: null };
    }

    // Only its name, folder or project changed, so the new words still fit
    return { saved: await loreService.updateLore(base.id, withNewVersion(changes, latest.updated_at)) };
  }
}

// Newer words are never written over until the writer has chosen: then `newerEntry` is there
export function useLoreSaving(onSaved: (entry: ProjectLoreEntry) => Promise<void>) {
  const [isPending, setIsPending] = useState(false);
  const [problem, setProblem] = useState("");
  const [newerEntry, setNewerEntry] = useState<LoreDetails | null>(null);

  async function save(changes: LorePayload, base: LoreDetails) {
    setIsPending(true);
    setProblem("");
    setNewerEntry(null);

    try {
      const { saved, newer } = await send(changes, base);
      if (newer) {
        setNewerEntry(newer);
      } else if (saved) {
        await onSaved(saved);
      } else {
        setProblem("This entry no longer exists. It may have been deleted.");
      }
    } catch (error) {
      setProblem(getLoreSaveErrorMessage(error));
    }

    setIsPending(false);
  }

  return { isPending, problem, newerEntry, setProblem, save };
}
