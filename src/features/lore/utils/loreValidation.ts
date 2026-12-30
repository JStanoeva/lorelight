import type { FormErrors } from "../../../shared/hooks/useForm.ts";
import { cleanText, isBlank } from "../../../shared/utils/cleanText.ts";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import type { ErrorLike } from "../../../shared/utils/getErrorMessage.ts";
import { countCharacters, getLinkError } from "../../../shared/utils/validators.ts";
import { getBodyWords } from "./bodyWords.ts";
import type { StoredRow } from "./storedFields.ts";
import { getTagsError } from "./tags.ts";

// Everything about an entry that isn't one of its fields
export interface LoreValues {
  title: string;
  project_id: string;
  folder_id: string;
  category: string;
  tagsText: string;
  image_url: string;
  // The writer took the painting of the category away
  hides_cover: boolean;
  is_public: boolean;
}

// The same limits as the database check constraints
export const LORE_TITLE_MAX = 100;
export const LORE_CHARACTERS_MAX = 50000;
const ROWS_MAX = 300;

const TOO_LONG_MESSAGE = "This entry is too long. It can have up to 50,000 characters.";
const TOO_LARGE_MESSAGE =
  "This entry is too large to save. Usually that's a very big table. Please make it smaller, or divide it between two entries.";
const PROJECT_GONE_MESSAGE = "The chosen project no longer exists. Choose another project and try again.";

export function getLoreSaveErrorMessage(error: unknown) {
  const saveError = error as ErrorLike | null | undefined;

  // 23503 on the project's key: the project was deleted while this save waited for it
  // (moving its lore before deleting it locks the project, migration 006)
  if (saveError?.code === "23503" && saveError.message?.includes("lore_entries_project_id_fkey")) {
    return PROJECT_GONE_MESSAGE;
  }
  // Any other 23503: the chosen folder was deleted after the page loaded it
  if (saveError?.code === "23503") {
    return "The chosen folder no longer exists. Choose another one, or Unfiled.";
  }
  // 42501: the database only accepts lore in the user's own projects, and the page only lists
  // those, so the chosen project was deleted after the page loaded it (e.g. in another tab)
  if (saveError?.code === "42501") {
    return PROJECT_GONE_MESSAGE;
  }
  if (saveError?.details === "lore_entries_description_length") {
    return TOO_LONG_MESSAGE;
  }
  // Many tiny cells can need more room than their letters
  if (saveError?.details === "lore_entries_body_shape") {
    return TOO_LARGE_MESSAGE;
  }
  return getErrorMessage(error);
}

// The database's own code for "somebody saved a newer version in the meantime"
export function isNewerVersionError(error: unknown) {
  return (error as ErrorLike | null | undefined)?.code === "PT409";
}

function getTitleLengthError(title: string) {
  return countCharacters(cleanText(title)) > LORE_TITLE_MAX
    ? `The title can be at most ${LORE_TITLE_MAX} characters.`
    : "";
}

// For a rename: a name can be changed there, but not taken away
export function getLoreTitleError(title: string) {
  return isBlank(title) ? "Enter a title for your lore entry." : getTitleLengthError(title);
}

export function validateLore(values: LoreValues) {
  const errors: FormErrors<LoreValues> = {};

  const titleError =
    values.is_public && isBlank(values.title) ? "A public entry needs a title." : getTitleLengthError(values.title);
  if (titleError) {
    errors.title = titleError;
  }

  const tagsError = getTagsError(values.tagsText);
  if (tagsError) {
    errors.tagsText = tagsError;
  }

  const imageError = getLinkError(values.image_url.trim());
  if (imageError) {
    errors.image_url = imageError;
  }

  return errors;
}

export function getLengthError(rows: StoredRow[]) {
  if (rows.length > ROWS_MAX) {
    return `This entry has too many fields. They can fill up to ${ROWS_MAX} rows.`;
  }

  return countCharacters(getBodyWords({ rows })) > LORE_CHARACTERS_MAX ? TOO_LONG_MESSAGE : "";
}
