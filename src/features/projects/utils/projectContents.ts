import type { LoreDetails, ProjectLoreEntry } from "../../lore/services/loreService.ts";
import { getCategory } from "../../lore/utils/getCategory.ts";
import { isNewer } from "../../lore/utils/shownEntry.ts";
import { cleanText } from "../../../shared/utils/cleanText.ts";
import { compareNames } from "../../../shared/utils/compareNames.ts";
import type { EntryOrder } from "../constants/entryOrders.ts";
import type { ProjectData } from "../hooks/useProject.ts";
import type { LoreFolder } from "../services/folderService.ts";
import type { SavedProject } from "../services/projectService.ts";

export interface FolderNode {
  folder: LoreFolder;
  subfolders: FolderNode[];
  entries: ProjectLoreEntry[];
  // With the entries of its subfolders
  entryCount: number;
}

// What the writer arranged comes first. Without a place, new things stand last.
function comparePlaces(a: { position: number | null }, b: { position: number | null }) {
  return (a.position ?? Infinity) - (b.position ?? Infinity) || 0;
}

export function isArranged(items: { position: number | null }[]) {
  return items.some((item) => item.position !== null);
}

export function sortFolders(folders: LoreFolder[]) {
  return folders.toSorted((a, b) => comparePlaces(a, b) || compareNames(a.name, b.name));
}

// Folders inside folders, and the entries that stand in none of them. A folder or an entry whose
// place isn't in the list (just deleted in another tab) stands at the top instead of getting lost.
export function getFolderTree(folders: LoreFolder[], entries: ProjectLoreEntry[], isWithoutEmpty = false) {
  const ids = new Set(folders.map((folder) => folder.id));
  const getKnownId = (id: string | null) => (id && ids.has(id) ? id : null);

  function getNodes(parentId: string | null): FolderNode[] {
    const nodes = sortFolders(folders.filter((folder) => getKnownId(folder.parent_id) === parentId)).map((folder) => {
      const subfolders = getNodes(folder.id);
      const ownEntries = entries.filter((entry) => entry.folder_id === folder.id);
      const entryCount = subfolders.reduce((count, node) => count + node.entryCount, ownEntries.length);
      return { folder, subfolders, entries: ownEntries, entryCount };
    });
    return isWithoutEmpty ? nodes.filter((node) => node.entryCount > 0) : nodes;
  }

  return {
    folders: getNodes(null),
    unfiled: entries.filter((entry) => getKnownId(entry.folder_id) === null),
  };
}

// The same folders in the order of the tree, each before the ones inside it
export function getFoldersInOrder(folders: LoreFolder[]) {
  const flatten = (nodes: FolderNode[]): LoreFolder[] =>
    nodes.flatMap((node) => [node.folder, ...flatten(node.subfolders)]);
  return flatten(getFolderTree(folders, []).folders);
}

// From the top folder down to this one
export function getFolderPath(folders: LoreFolder[], folderId: string | null) {
  const path: LoreFolder[] = [];
  let folder = folders.find((item) => item.id === folderId);

  while (folder && !path.includes(folder)) {
    const parentId = folder.parent_id;
    path.unshift(folder);
    folder = folders.find((item) => item.id === parentId);
  }

  return path;
}

// "People / Keepers", or "" for an unfiled entry
export function getFolderLabel(folders: LoreFolder[], folderId: string | null) {
  return getFolderPath(folders, folderId)
    .map((folder) => folder.name)
    .join(" / ");
}

export function sortEntries(entries: ProjectLoreEntry[], order: EntryOrder) {
  // The database writes every date the same way, so the texts sort like the dates. Entries made
  // in one step share a date: their ids keep them in the same order every time.
  const byDate = (a: ProjectLoreEntry, b: ProjectLoreEntry) =>
    a.created_at === b.created_at ? (a.id < b.id ? -1 : 1) : a.created_at < b.created_at ? -1 : 1;
  const byName = (a: ProjectLoreEntry, b: ProjectLoreEntry) => compareNames(a.title, b.title) || byDate(a, b);
  const byCategory = (a: ProjectLoreEntry, b: ProjectLoreEntry) =>
    compareNames(getCategory(a.category).label, getCategory(b.category).label) || byName(a, b);

  const byPlace = (a: ProjectLoreEntry, b: ProjectLoreEntry) => comparePlaces(a, b) || byDate(a, b);

  return entries.toSorted({ created: byDate, name: byName, category: byCategory, manual: byPlace }[order]);
}

// Looks in titles, tags and the names of the folders
export function filterEntries(entries: ProjectLoreEntry[], folders: LoreFolder[], filterText: string) {
  const query = cleanText(filterText).toLowerCase();

  if (!query) {
    return entries;
  }

  return entries.filter((entry) =>
    [entry.title, getFolderLabel(folders, entry.folder_id), ...(entry.tags ?? [])].some((text) =>
      text.toLowerCase().includes(query),
    ),
  );
}

// The with* helpers are updaters for useProject's updateData
export function withSavedFolder(data: ProjectData, savedFolder: LoreFolder): ProjectData {
  return {
    ...data,
    folders: [...data.folders.filter((folder) => folder.id !== savedFolder.id), savedFolder],
  };
}

// Answers can arrive in another order than they were asked for, and the newest one stays
export function withSavedProject(data: ProjectData, saved: SavedProject): ProjectData {
  const { project } = data;
  return !project || isNewer(project, saved) ? data : { ...data, project: { ...project, ...saved } };
}

// As an entry of it was just told about its project
export function withNewerProject(data: ProjectData, answered: LoreDetails["project"]): ProjectData {
  const { project } = data;
  if (project?.id !== answered.id || !isNewer(answered, project)) {
    return data;
  }

  // The answer has nothing else of it, so the project keeps its date: saving asks for newer words
  const { title, is_public } = answered;
  return { ...data, project: { ...project, title, is_public } };
}

// In another project it isn't one of these entries any more
export function withSavedEntry(data: ProjectData, savedEntry: ProjectLoreEntry): ProjectData {
  return {
    ...data,
    entries: data.entries.flatMap((entry) => {
      if (entry.id !== savedEntry.id) return entry;
      return savedEntry.project_id === entry.project_id ? savedEntry : [];
    }),
  };
}

// Like the database's set_lore_order: the places count from 1
export function withEntryOrder(data: ProjectData, entryIds: string[]): ProjectData {
  const places = new Map(entryIds.map((id, index) => [id, index + 1]));

  return {
    ...data,
    entries: data.entries.map((entry) => ({ ...entry, position: places.get(entry.id) ?? entry.position })),
  };
}

// Like set_folder_order: a folder that isn't listed loses its place, so [] means "by name"
export function withFolderOrder(data: ProjectData, folderIds: string[]): ProjectData {
  const places = new Map(folderIds.map((id, index) => [id, index + 1]));

  return {
    ...data,
    folders: data.folders.map((folder) => ({ ...folder, position: places.get(folder.id) ?? null })),
  };
}

// Like the database: a deleted folder's entries go to Unfiled, its subfolders move up one level
export function withoutFolder(data: ProjectData, folderId: string): ProjectData {
  const parentId = data.folders.find((folder) => folder.id === folderId)?.parent_id ?? null;

  return {
    ...data,
    folders: data.folders
      .filter((folder) => folder.id !== folderId)
      .map((folder) => (folder.parent_id === folderId ? { ...folder, parent_id: parentId } : folder)),
    entries: data.entries.map((entry) => (entry.folder_id === folderId ? { ...entry, folder_id: null } : entry)),
  };
}

export function withNewEntry(data: ProjectData, newEntry: ProjectLoreEntry): ProjectData {
  return { ...data, entries: [...data.entries, newEntry] };
}

export function withoutEntry(data: ProjectData, entryId: string): ProjectData {
  return {
    ...data,
    entries: data.entries.filter((entry) => entry.id !== entryId),
  };
}
