import { cleanText, isBlank } from "../../../shared/utils/cleanText.ts";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import type { ErrorLike } from "../../../shared/utils/getErrorMessage.ts";
import { countCharacters } from "../../../shared/utils/validators.ts";

interface NamedFolder {
  id: string;
  name: string;
}

// Same rules as the database: 1–50 characters after trimming, unique among folders that stand
// next to each other, ignoring case
export const FOLDER_NAME_MAX = 50;
export const MAX_FOLDER_LEVELS = 3;

export const DUPLICATE_MESSAGE = "There's already a folder with that name here.";

export function isFolderNameTaken(name: string, siblings: NamedFolder[], folderId: string | null = null) {
  const lowerName = cleanText(name).toLowerCase();
  return siblings.some((folder) => folder.id !== folderId && cleanText(folder.name).toLowerCase() === lowerName);
}

// `siblings` are the folders it stands next to. `folderId` is the folder being renamed (null when
// creating), so it may keep its own name.
export function validateFolderName(name: string, siblings: NamedFolder[], folderId: string | null = null) {
  const cleanName = cleanText(name);

  if (isBlank(cleanName)) {
    return "Enter a folder name.";
  }

  if (countCharacters(cleanName) > FOLDER_NAME_MAX) {
    return `Folder names can be at most ${FOLDER_NAME_MAX} characters.`;
  }

  if (cleanName.toLowerCase() === "unfiled") {
    return "Unfiled is the place for entries without a folder. Choose another name.";
  }

  if (isFolderNameTaken(cleanName, siblings, folderId)) {
    return DUPLICATE_MESSAGE;
  }

  return "";
}

// What the form couldn't see, because it happened in another tab
export function getFolderErrorMessage(error: unknown) {
  const folderError = error as ErrorLike | null | undefined;

  switch (folderError?.code) {
    case "23505":
      return DUPLICATE_MESSAGE;
    case "23503":
      return "That folder no longer exists.";
    default:
      return folderError?.details === "lore_folders_place"
        ? `Folders can be ${MAX_FOLDER_LEVELS} levels deep.`
        : getErrorMessage(error);
  }
}
