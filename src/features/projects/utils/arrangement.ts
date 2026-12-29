import type { LoreFolder } from "../services/folderService.ts";
import { MAX_FOLDER_LEVELS } from "./folderValidation.ts";
import { getFolderPath } from "./projectContents.ts";

// Takes `id` out of the list and puts it right before or after `targetId`
export function placeBeside(ids: string[], id: string, targetId: string, isAfter: boolean) {
  const others = ids.filter((item) => item !== id);
  return others.toSpliced(others.indexOf(targetId) + (isAfter ? 1 : 0), 0, id);
}

// The order to save for the whole project, after an entry got another place in `shownIds`: the
// lore of one folder, as it stands on the page. The other entries keep their places.
export function placeEntry(
  projectIds: string[],
  shownIds: string[],
  id: string,
  targetId: string,
  isAfter: boolean,
) {
  const placedIds = placeBeside(shownIds, id, targetId, isAfter);
  const placed = new Set(placedIds);

  let next = 0;
  return projectIds.map((item) => (placed.has(item) ? placedIds[next++] : item));
}

// Not into itself or a folder inside it, and never deeper than three levels
export function canPlaceFolder(folders: LoreFolder[], folderId: string, parentId: string | null) {
  const path = getFolderPath(folders, parentId);
  const countLevels = (id: string): number =>
    1 + Math.max(0, ...folders.filter((folder) => folder.parent_id === id).map((folder) => countLevels(folder.id)));

  return !path.some((folder) => folder.id === folderId) && path.length + countLevels(folderId) <= MAX_FOLDER_LEVELS;
}
