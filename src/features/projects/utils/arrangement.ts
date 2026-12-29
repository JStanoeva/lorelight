import type { LoreFolder } from "../services/folderService.ts";
import { MAX_FOLDER_LEVELS } from "./folderValidation.ts";
import { getFolderPath } from "./projectContents.ts";

// Right before or after something else in the same list
export interface Place {
  besideId: string;
  isAfter: boolean;
}

// Only `id` changes its place, or joins the list
export function placeBeside(ids: string[], id: string, { besideId, isAfter }: Place) {
  const others = ids.filter((item) => item !== id);
  return others.toSpliced(others.indexOf(besideId) + (isAfter ? 1 : 0), 0, id);
}

// The order to save for the whole project. `shownIds` is the list the entry was placed in, as it
// stands on the page. Lore outside of that list keeps its places.
export function placeEntry(projectIds: string[], shownIds: string[], id: string, place: Place) {
  const placedIds = placeBeside(shownIds, id, place);
  const placed = new Set(placedIds);
  // From another folder, it takes a place beside its new neighbour first
  const places = shownIds.includes(id) ? projectIds : placeBeside(projectIds, id, place);

  let next = 0;
  return places.map((item) => (placed.has(item) ? placedIds[next++] : item));
}

// Not into itself or a folder inside it, and never deeper than three levels
export function canPlaceFolder(folders: LoreFolder[], folderId: string, parentId: string | null) {
  const path = getFolderPath(folders, parentId);
  const countLevels = (id: string): number =>
    1 + Math.max(0, ...folders.filter((folder) => folder.parent_id === id).map((folder) => countLevels(folder.id)));

  return !path.some((folder) => folder.id === folderId) && path.length + countLevels(folderId) <= MAX_FOLDER_LEVELS;
}
