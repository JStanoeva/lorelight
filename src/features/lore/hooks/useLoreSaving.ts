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

// What there is to save over this version of the entry
type GetChanges = (base: LoreDetails) => LorePayload;

async function send(getChanges: GetChanges, base: LoreDetails): Promise<SaveResult> {
  try {
    return { saved: await loreService.updateLore(base.id, withNewVersion(getChanges(base), base.updated_at)) };
  } catch (error) {
    if (!isNewerVersionError(error)) {
      throw error;
    }

    const latest = await loreService.getLoreById(base.id);
    if (!latest || !hasSameWords(latest, base)) {
      return latest ? { newer: latest } : { saved: null };
    }

    // Only something around the words changed, so the new ones still fit. But others may read them now.
    return { saved: await loreService.updateLore(base.id, withNewVersion(getChanges(latest), latest.updated_at)) };
  }
}

interface SaveOptions {
  // Known from the beginning, when unsaved words come back
  openedNewerEntry: LoreDetails | null;
  onSaved: (entry: ProjectLoreEntry) => Promise<void>;
  // `base`: the version these words were about to be written over
  onNewer: (newer: LoreDetails, base: LoreDetails) => void;
}

// Newer words are never written over until the writer has chosen: then `newerEntry` is there
export function useLoreSaving({ openedNewerEntry, onSaved, onNewer }: SaveOptions) {
  const [isPending, setIsPending] = useState(false);
  const [problem, setProblem] = useState("");
  const [newerEntry, setNewerEntry] = useState(openedNewerEntry);

  async function save(getChanges: GetChanges, base: LoreDetails) {
    setIsPending(true);
    setProblem("");
    setNewerEntry(null);

    try {
      const { saved, newer } = await send(getChanges, base);
      if (newer) {
        setNewerEntry(newer);
        onNewer(newer, base);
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
