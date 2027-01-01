import { useCallback, useEffect, useMemo, useState } from "react";
import { loreService } from "../services/loreService.ts";
import type { LinkedLore, LoreDetails, ProjectLoreEntry } from "../services/loreService.ts";
import { getLinkedLoreById, toLinkedLore } from "../utils/linkedLore.ts";
import type { MentionNames } from "../utils/mentionNode.ts";
import { getNamedIds, getPlacedNames } from "../utils/placeNames.ts";
import type { StoredRow } from "../utils/storedFields.ts";

// What the fields of an entry know about other entries while it's written
export interface LoreNames extends MentionNames {
  // What can be mentioned: the other entries of its project
  projectLore: LinkedLore[];
  // Others already read this page. Then the new name of a private entry stays with its writer.
  keepsNames: boolean;
}

interface LoreNamesOptions {
  entry: LoreDetails;
  // As it was opened
  savedRows: StoredRow[];
  rows: StoredRow[];
  // Loaded together with the entry
  linkedLore: LinkedLore[];
  // Of its project
  projectEntries: ProjectLoreEntry[];
  keepsNames: boolean;
}

export function useLoreNames(options: LoreNamesOptions) {
  const { entry, savedRows, rows, linkedLore, projectEntries, keepsNames } = options;
  const { id: entryId, project } = entry;
  const [newLinks, setNewLinks] = useState<LinkedLore[]>([]);
  const addLinks = useCallback((lore: LinkedLore[]) => setNewLinks((links) => [...links, ...lore]), []);

  const projectLore = useMemo(
    () => toLinkedLore(projectEntries, project).filter(({ id }) => id !== entryId),
    [projectEntries, project, entryId],
  );
  // The last ones win: the project's own list has the newest names
  const linkedLoreById = useMemo(
    () => getLinkedLoreById([...newLinks, ...linkedLore, ...projectLore], false),
    [newLinks, linkedLore, projectLore],
  );

  // Links and mentions that were pasted from another page
  const unknownIds = useMemo(
    () => getNamedIds(rows).filter((id) => !linkedLoreById.has(id)).join(),
    [rows, linkedLoreById],
  );
  useEffect(() => {
    if (!unknownIds) {
      return;
    }

    let isStale = false;
    // Without an answer they stay plain names
    loreService.getLinkedLore(unknownIds.split(",")).then(
      (lore) => {
        if (!isStale && lore.length > 0) addLinks(lore);
      },
      () => {},
    );
    return () => {
      isStale = true;
    };
  }, [unknownIds, addLinks]);

  // A name stays known when its mention is cut out, to be pasted somewhere else
  const [placedNames, setPlacedNames] = useState(() => getPlacedNames(savedRows));
  const shownNames = useMemo(() => getPlacedNames(rows), [rows]);
  if ([...shownNames].some(([id, name]) => placedNames.get(id) !== name)) {
    setPlacedNames(new Map([...placedNames, ...shownNames]));
  }

  const names: LoreNames = useMemo(
    () => ({ linkedLore: linkedLoreById, placedNames, projectLore, keepsNames }),
    [linkedLoreById, placedNames, projectLore, keepsNames],
  );

  return { names, addLinks };
}
