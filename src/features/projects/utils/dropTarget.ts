import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import type { LoreFolder } from "../services/folderService.ts";
import { canPlaceFolder, placeBeside } from "./arrangement.ts";
import type { Place } from "./arrangement.ts";
import { DUPLICATE_MESSAGE, isFolderNameTaken, MAX_FOLDER_LEVELS } from "./folderValidation.ts";
import { getFolderPath, sortFolders } from "./projectContents.ts";

export interface DragItem {
  type: "folder" | "entry";
  id: string;
}

// The row under the pointer. "index" is an entry in the project page's own list.
export type DropTarget =
  | { type: "project" }
  | { type: "unfiled" }
  | { type: "folder" | "entry" | "index"; id: string };

export interface Destination {
  // null: the top level for a folder, Unfiled for an entry
  parentId: string | null;
  // Without a place it stands last
  place?: Place;
  // The place is meant in the project page's own list, which shows all folders together
  isInIndex?: boolean;
}

export interface Drop extends Destination {
  // How the row shows what would happen
  mark: "before" | "after" | "inside" | "blocked";
  // Why it can't go there
  error?: string;
}

interface Item {
  id: string;
}

function isSameOrder(items: Item[], id: string, place: Place) {
  const ids = items.map((item) => item.id);
  return placeBeside(ids, id, place).join() === ids.join();
}

// `ratio`: how far down the row the pointer is, from 0 to 1. `entries`: as they stand on the page.
// null: nothing would change here.
export function getEntryDrop(
  entries: ProjectLoreEntry[],
  entryId: string,
  target: DropTarget,
  ratio: number,
): Drop | null {
  const entry = entries.find((item) => item.id === entryId);
  if (!entry || target.type === "project") {
    return null;
  }

  if (target.type === "unfiled" || target.type === "folder") {
    const parentId = target.type === "folder" ? target.id : null;
    return parentId === entry.folder_id ? null : { mark: "inside", parentId };
  }

  const other = entries.find((item) => item.id === target.id);
  if (!other || other === entry) {
    return null;
  }

  // A drop in the page's own list only changes the order
  const isInIndex = target.type === "index";
  const parentId = isInIndex ? entry.folder_id : other.folder_id;
  const list = isInIndex ? entries : entries.filter((item) => item.folder_id === parentId);

  // In its own list, the middle of the next row already means "after it"
  let threshold = 0.5;
  if (list.includes(entry)) {
    threshold = list.indexOf(entry) < list.indexOf(other) ? 0.4 : 0.6;
  }

  const place = { besideId: other.id, isAfter: ratio > threshold };
  if (isSameOrder(list, entryId, place)) {
    return null;
  }
  return { mark: place.isAfter ? "after" : "before", parentId, place, isInIndex };
}

function getFolderSpot(folders: LoreFolder[], target: DropTarget, ratio: number): Drop | null {
  if (target.type === "project") {
    return { mark: "inside", parentId: null };
  }

  // Unfiled always stands under the folders
  if (target.type === "unfiled") {
    const last = sortFolders(folders.filter((folder) => folder.parent_id === null)).at(-1);
    return last ? { mark: "before", parentId: null, place: { besideId: last.id, isAfter: true } } : null;
  }

  const other = target.type === "folder" && folders.find((folder) => folder.id === target.id);
  if (!other) {
    return null;
  }

  if (ratio >= 0.25 && ratio <= 0.75) {
    return { mark: "inside", parentId: other.id };
  }
  const isAfter = ratio > 0.75;
  return { mark: isAfter ? "after" : "before", parentId: other.parent_id, place: { besideId: other.id, isAfter } };
}

// The edges of a folder's row mean beside it, its middle means inside
export function getFolderDrop(
  folders: LoreFolder[],
  folderId: string,
  target: DropTarget,
  ratio: number,
): Drop | null {
  const folder = folders.find((item) => item.id === folderId);
  const spot = getFolderSpot(folders, target, ratio);
  if (!folder || !spot || spot.parentId === folderId || spot.place?.besideId === folderId) {
    return null;
  }

  const { parentId, place } = spot;
  const siblings = sortFolders(folders.filter((item) => item.parent_id === parentId));
  if (folder.parent_id === parentId && (!place || isSameOrder(siblings, folderId, place))) {
    return null;
  }

  let error;
  if (getFolderPath(folders, parentId).some((item) => item.id === folderId)) {
    error = "A folder can't go into itself.";
  } else if (!canPlaceFolder(folders, folderId, parentId)) {
    error = `Folders can be ${MAX_FOLDER_LEVELS} levels deep.`;
  } else if (isFolderNameTaken(folder.name, siblings, folderId)) {
    error = DUPLICATE_MESSAGE;
  }
  return error ? { mark: "blocked", parentId, error } : spot;
}
