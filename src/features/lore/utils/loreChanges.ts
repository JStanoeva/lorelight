import type { TablesUpdate } from "../../../lib/database.types.ts";
import { cleanText, isBlank } from "../../../shared/utils/cleanText.ts";
import type { LoreDetails } from "../services/loreService.ts";
import type { LinkedLoreById } from "./linkedLore.ts";
import type { LoreValues } from "./loreValidation.ts";
import { placeNames, withNamesForReaders } from "./placeNames.ts";
import { isObject } from "./readJson.ts";
import { getStoredTags, isHiddenField, toSavedBody, toSavedRows } from "./storedFields.ts";
import type { StoredRow } from "./storedFields.ts";
import { formatTags, parseTags } from "./tags.ts";

// The columns users are allowed to update
export type LorePayload = Pick<
  TablesUpdate<"lore_entries">,
  "project_id" | "folder_id" | "position" | "title" | "category" | "tags" | "image_url" | "is_public" | "body"
>;

// A new entry has no name and no words until its writer gives it some
export const NEW_LORE = { title: "", category: "other", description: "", is_public: false };

// null becomes "" because form fields need strings. After a failed save, useForm focuses the
// first invalid one in this order.
export function toLoreFormValues(entry: LoreDetails, rows: StoredRow[]): LoreValues {
  return {
    title: entry.title,
    project_id: entry.project_id,
    folder_id: entry.folder_id ?? "",
    category: entry.category,
    tagsText: formatTags(getStoredTags(entry, rows)),
    image_url: entry.image_url ?? "",
    hides_cover: entry.hides_cover,
    is_public: entry.is_public,
  };
}

// The entry was changed in the sidebar, or in another tab, while its form is open. What its writer
// hasn't touched follows, except tags: like the words, they're compared when it's saved.
export function getFollowedValues(values: LoreValues, before: LoreValues, now: LoreValues): Partial<LoreValues> {
  const names = Object.keys(now) as (keyof LoreValues)[];
  const followed = names.filter((name) => {
    if (now[name] === before[name] || name === "tagsText") return false;
    if (name === "title") return true;
    // The new folder is one of the old project
    return name === "folder_id" ? values.project_id === before.project_id : values[name] === before[name];
  });

  return Object.fromEntries(followed.map((name) => [name, now[name]]));
}

interface LoreVersion {
  // As it stands now. A rename or a move in the sidebar is already in it.
  entry: LoreDetails;
  // As it was when the writer opened it, with its fields
  openedEntry: LoreDetails;
  openedRows: StoredRow[];
}

// Which names of other entries get saved
export interface NameRule {
  linkedLore: LinkedLoreById;
  // Whether others can read this entry, until now and from now on
  wasPublic: boolean;
  willBePublic: boolean;
  // Published somewhere else since it was opened: the names readers know from there. They have never
  // read the ones in these rows.
  placedNames?: Map<string, string>;
}

// Only what the writer changed. So saving never takes back what was changed somewhere else, and an
// entry from before there were fields stays as it is until somebody writes in it.
export function getLoreChanges(
  values: LoreValues,
  rows: StoredRow[],
  { entry, openedEntry, openedRows }: LoreVersion,
  { linkedLore, wasPublic, willBePublic, placedNames }: NameRule,
): LorePayload {
  const changes: LorePayload = {};

  // Of invisible characters alone, it would be a link nobody can see
  const title = isBlank(values.title) ? "" : cleanText(values.title);
  if (title !== entry.title) changes.title = title;
  if (values.category !== entry.category) changes.category = values.category;
  if (values.is_public !== entry.is_public) changes.is_public = values.is_public;

  const imageUrl = values.image_url.trim() || null;
  if (imageUrl !== entry.image_url) changes.image_url = imageUrl;

  // In another folder an entry stands last until its writer arranges it
  const folderId = values.folder_id || null;
  if (values.project_id !== entry.project_id) changes.project_id = values.project_id;
  if (changes.project_id || folderId !== entry.folder_id) {
    changes.folder_id = folderId;
    changes.position = null;
  }

  const tagsField = rows.flat().find((field) => field.type === "tags");
  const tags = tagsField ? parseTags(values.tagsText) : [];
  const publicTags = tagsField && isHiddenField(tagsField) ? [] : tags;
  if (JSON.stringify(publicTags) !== JSON.stringify(entry.tags)) changes.tags = publicTags;

  const openedWords = JSON.stringify(toSavedRows(openedRows, getStoredTags(openedEntry, openedRows)));
  const isWritten = (newRows: StoredRow[]) => JSON.stringify(toSavedRows(newRows, tags)) !== openedWords;
  // As long as others read this entry, a private one that's mentioned here keeps the name they know
  const knownRows = placedNames
    ? rows.map((row) => row.map((field) => withNamesForReaders(field, { linkedLore, placedNames })))
    : rows;
  const namedRows = placeNames(knownRows, linkedLore, !wasPublic || !willBePublic);
  if (
    // With them, because only a body is refused when there's a newer version
    changes.tags ||
    values.hides_cover !== openedEntry.hides_cover ||
    isWritten(rows) ||
    // A new name alone is no reason to save, except when readers are about to see it
    (willBePublic && !wasPublic && isWritten(namedRows))
  ) {
    changes.body = toSavedBody(openedEntry, toSavedRows(namedRows, tags), values.hides_cover);
  }

  return changes;
}

// Whether the words are still the ones the writer started from. Then only something around them has
// changed, like the folder, and the new words can be saved.
export function hasSameWords(entry: LoreDetails, openedEntry: LoreDetails) {
  const getWords = ({ body, whole, description, tags }: LoreDetails) =>
    JSON.stringify([whole?.body ?? body ?? description, tags]);
  return getWords(entry) === getWords(openedEntry);
}

// The same changes, written over a newer version
export function withNewVersion(changes: LorePayload, updatedAt: string): LorePayload {
  return isObject(changes.body) ? { ...changes, body: { ...changes.body, whole: updatedAt } } : changes;
}
