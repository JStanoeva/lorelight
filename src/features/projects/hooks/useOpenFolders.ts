import { useState } from "react";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import type { LoreFolder } from "../services/folderService.ts";
import { getFolderPath, getFolderTree } from "../utils/projectContents.ts";

// Stands for the entries without a folder
export const UNFILED = "unfiled";

// Remembers which folders of the sidebar are open, while the project is open
export function useOpenFolders(folders: LoreFolder[], entries: ProjectLoreEntry[], activeEntryId?: string) {
  // A project opens with its first folder and the unfiled lore in view
  const [openIds, setOpenIds] = useState(() => {
    const [firstNode] = getFolderTree(folders, entries).folders;
    return firstNode ? [firstNode.folder.id, UNFILED] : [UNFILED];
  });

  // Opens a folder and the ones around it
  function reveal(folderId: string | null) {
    const ids = folderId ? getFolderPath(folders, folderId).map((folder) => folder.id) : [UNFILED];
    setOpenIds((current) => [...new Set([...current, ...ids])]);
  }

  // Opening an entry also opens the way to it, set during render like the page's own data
  const [revealedEntryId, setRevealedEntryId] = useState<string>();
  if (activeEntryId !== revealedEntryId) {
    setRevealedEntryId(activeEntryId);
    const activeEntry = entries.find((entry) => entry.id === activeEntryId);
    if (activeEntry) {
      reveal(activeEntry.folder_id);
    }
  }

  function toggle(id: string) {
    setOpenIds((current) => (current.includes(id) ? current.filter((openId) => openId !== id) : [...current, id]));
  }

  return {
    openIds,
    toggle,
    reveal,
    openAll: () => setOpenIds([UNFILED, ...folders.map((folder) => folder.id)]),
    closeAll: () => setOpenIds([]),
  };
}

export type OpenFolders = ReturnType<typeof useOpenFolders>;
