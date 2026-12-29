import { changeAppreciationCount } from "../../appreciation/utils/appreciationCount.ts";
import type { AppreciationChange } from "../../appreciation/utils/appreciationCount.ts";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import { cleanText } from "../../../shared/utils/cleanText.ts";
import type { ProjectData } from "../hooks/useProject.ts";
import type { LoreFolder } from "../services/folderService.ts";

// A null folderId gives the unfiled entries
export function getFolderEntries(entries: ProjectLoreEntry[], folderId: string | null) {
  return entries.filter((entry) => entry.folder_id === folderId);
}

export function filterEntries(entries: ProjectLoreEntry[], filterText: string) {
  const query = cleanText(filterText).toLowerCase();
  return query ? entries.filter((entry) => entry.title.toLowerCase().includes(query)) : entries;
}

// Case-insensitive, like the database's own sorting
export function sortFolders(folders: LoreFolder[]) {
  return [...folders].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
}

// The with* helpers are updaters for useProject's updateData
export function withSavedFolder(data: ProjectData, savedFolder: LoreFolder): ProjectData {
  return {
    ...data,
    folders: sortFolders([...data.folders.filter((folder) => folder.id !== savedFolder.id), savedFolder]),
  };
}

// Like the database, which moves a deleted folder's entries to the top level
export function withoutFolder(data: ProjectData, folderId: string): ProjectData {
  return {
    ...data,
    folders: data.folders.filter((folder) => folder.id !== folderId),
    entries: data.entries.map((entry) => (entry.folder_id === folderId ? { ...entry, folder_id: null } : entry)),
  };
}

export function withoutEntry(data: ProjectData, entryId: string): ProjectData {
  return {
    ...data,
    entries: data.entries.filter((entry) => entry.id !== entryId),
  };
}

export function withAppreciationChange(
  data: ProjectData,
  entryId: string,
  change: AppreciationChange,
): ProjectData {
  return {
    ...data,
    entries: data.entries.map((entry) => (entry.id === entryId ? changeAppreciationCount(entry, change) : entry)),
  };
}

export function formatEntryCount(count: number) {
  if (count === 0) return "No entries";
  if (count === 1) return "1 entry";
  return `${count} entries`;
}

export function getNewEntryPath(projectId: string, folderId: string | null = null) {
  const path = `/lore/create?projectId=${projectId}`;
  return folderId ? `${path}&folderId=${folderId}` : path;
}
