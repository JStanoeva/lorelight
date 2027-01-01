import type { TablesUpdate } from "../../../lib/database.types.ts";
import { cleanText, isBlank } from "../../../shared/utils/cleanText.ts";
import { getFingerprint } from "../../../shared/utils/fingerprint.ts";
import type { LoreDetails } from "../services/loreService.ts";
import { withKeys } from "./arrangeFields.ts";
import { hideLikeIn } from "./fieldHistory.ts";
import { withSavedLines } from "./fieldLimits.ts";
import type { LinkedLoreById } from "./linkedLore.ts";
import { getLengthError, validateLore } from "./loreValidation.ts";
import type { LoreValues } from "./loreValidation.ts";
import { getPlacedNames, placeNames, withNamesForReaders } from "./placeNames.ts";
import { isObject, readList } from "./readJson.ts";
import { getStoredRows, getStoredTags, isHiddenField, toSavedBody, toSavedRows } from "./storedFields.ts";
import type { StoredRow } from "./storedFields.ts";
import { formatTags, parseTags } from "./tags.ts";
import { isEffectivelyPublic } from "./visibility.ts";

// The columns users are allowed to update
export type LorePayload = Pick<
  TablesUpdate<"lore_entries">,
  "project_id" | "folder_id" | "position" | "title" | "category" | "tags" | "image_url" | "is_public" | "body"
>;

// A new entry has no name and no words until its writer gives it some
export const NEW_LORE = { title: "", category: "other", description: "", is_public: false };

// The version that was saved last. It moves along with every save.
export interface LoreBase {
  savedEntry: LoreDetails;
  savedRows: StoredRow[];
}

// What stands on the page, and the saved version it goes over
export interface LoreWork extends LoreBase {
  values: LoreValues;
  rows: StoredRow[];
}

// Words on their way to the database. Until there's an answer, nobody knows whether they arrived.
export interface SentWords {
  print: string;
  values: LoreValues;
}

// null becomes "" because form fields need strings. When something can't be saved, useForm focuses
// the first invalid one in this order.
export function toLoreFormValues(entry: LoreDetails, rows: StoredRow[]): LoreValues {
  return {
    title: entry.title,
    category: entry.category,
    tagsText: formatTags(getStoredTags(entry, rows)),
    image_url: entry.image_url ?? "",
    hides_cover: entry.hides_cover,
  };
}

// Changed outside of its page: what the writer hasn't touched here follows, a new title always does.
// `sent`: what the page has sent itself, maybe older than what stands there by now.
export function getFollowedValues(
  values: LoreValues,
  before: LoreValues,
  now: LoreValues,
  sent: SentWords[] = [],
): Partial<LoreValues> {
  const names = Object.keys(now) as (keyof LoreValues)[];
  const followed = names.filter((name) => {
    const isOwn = sent.some((words) => words.values[name] === now[name]);
    if (now[name] === before[name] || isOwn || name === "tagsText") return false;
    return name === "title" || values[name] === before[name];
  });

  return Object.fromEntries(followed.map((name) => [name, now[name]]));
}

// Two versions with the same one have the same words
export function getWordsPrint({ body, whole, description, tags }: LoreDetails) {
  return getFingerprint([whole?.body ?? body ?? description, tags]);
}

// Whether these are the words the page knows, or some that came from it
export function hasKnownWords(entry: LoreDetails, { savedEntry }: Pick<LoreBase, "savedEntry">, sent: SentWords[]) {
  const print = getWordsPrint(entry);
  return print === getWordsPrint(savedEntry) || sent.some((words) => words.print === print);
}

// How a page goes on once the entry has changed outside of it. Somebody else's words don't count:
// the page stays over its own version until the writer has seen them.
export function followVersion(base: LoreBase, entry: LoreDetails, sent: SentWords[] = []) {
  const { body, whole, description, tags, hides_cover, updated_at } = base.savedEntry;
  const savedEntry = hasKnownWords(entry, base, sent)
    ? entry
    : { ...entry, body, whole, description, tags, hides_cover, updated_at };
  const isSame = getWordsPrint(savedEntry) === getWordsPrint(base.savedEntry);
  const savedRows = isSame ? base.savedRows : getStoredRows(savedEntry);
  const before = toLoreFormValues(base.savedEntry, base.savedRows);
  const now = toLoreFormValues(savedEntry, savedRows);

  return {
    savedEntry,
    savedRows,
    // The same object when nothing changes, so nothing is drawn or saved again
    follow: (values: LoreValues): LoreValues => {
      const followed = getFollowedValues(values, before, now, sent);
      return Object.keys(followed).length > 0 ? { ...values, ...followed } : values;
    },
  };
}

export function followEntry(work: LoreWork, entry: LoreDetails, sent: SentWords[] = []): LoreWork {
  const { follow, ...base } = followVersion(work, entry, sent);
  return { ...work, ...base, values: follow(work.values) };
}

// Chosen by the writer: these words go over somebody else's
export function overrideEntry(work: LoreWork, entry: LoreDetails): LoreWork {
  const { values, savedEntry } = followEntry(work, entry);
  const title = work.values.title === work.savedEntry.title ? savedEntry.title : work.values.title;
  return { ...work, values: { ...values, title }, savedEntry: entry, savedRows: getStoredRows(entry) };
}

// Of invisible characters alone, it would be a link nobody can see
export function toSavedTitle({ title }: LoreValues) {
  return isBlank(title) ? "" : cleanText(title);
}

// Which names of other entries get saved
export interface NameRule {
  linkedLore: LinkedLoreById;
  // Whether others can read this entry, until now and from now on
  wasPublic: boolean;
  willBePublic: boolean;
  // Published since these rows were opened: the names readers know from there. They have never read
  // the ones in these rows.
  placedNames?: Map<string, string>;
}

interface NameOptions {
  // What gets chosen together with this save
  choice: LorePayload;
  project: LoreDetails["project"];
  linkedLore: LinkedLoreById;
  hasReaderNames: boolean;
}

export function getNameRule({ values, savedEntry }: LoreWork, options: NameOptions): NameRule {
  const { choice, project, linkedLore, hasReaderNames } = options;
  const { id, is_public } = savedEntry;
  // The entry can mention itself
  const itself = { id, title: toSavedTitle(values), category: values.category, is_public: choice.is_public ?? is_public, project };
  const wasPublic = isEffectivelyPublic(savedEntry);
  return {
    linkedLore: new Map(linkedLore).set(id, itself),
    wasPublic,
    willBePublic: isEffectivelyPublic(itself),
    placedNames: wasPublic && !hasReaderNames ? getPlacedNames(getStoredRows(savedEntry)) : undefined,
  };
}

// Only what the writer changed. So saving never takes back what was changed somewhere else, and an
// entry from before there were fields stays as it is until somebody writes in it.
export function getLoreChanges(
  { values, rows, savedEntry, savedRows }: LoreWork,
  { linkedLore, wasPublic, willBePublic, placedNames }: NameRule,
): LorePayload {
  const changes: LorePayload = {};

  const title = toSavedTitle(values);
  if (title !== savedEntry.title) changes.title = title;
  if (values.category !== savedEntry.category) changes.category = values.category;

  const imageUrl = values.image_url.trim() || null;
  if (imageUrl !== savedEntry.image_url) changes.image_url = imageUrl;

  const tagsField = rows.flat().find((field) => field.type === "tags");
  const tags = tagsField ? parseTags(values.tagsText) : [];
  const publicTags = tagsField && isHiddenField(tagsField) ? [] : tags;
  if (JSON.stringify(publicTags) !== JSON.stringify(savedEntry.tags)) changes.tags = publicTags;

  const savedWords = JSON.stringify(toSavedRows(savedRows, getStoredTags(savedEntry, savedRows)));
  const isWritten = (newRows: StoredRow[]) => JSON.stringify(toSavedRows(newRows, tags)) !== savedWords;
  // As long as others read this entry, a private one that's mentioned here keeps the name they know
  const knownRows = placedNames
    ? rows.map((row) => row.map((field) => withNamesForReaders(field, { linkedLore, placedNames })))
    : rows;
  const namedRows = placeNames(knownRows, linkedLore, !wasPublic || !willBePublic);
  if (
    // Tags belong to the words
    changes.tags ||
    values.hides_cover !== savedEntry.hides_cover ||
    isWritten(rows) ||
    // A new name alone is no reason to save, except when readers are about to see it
    (willBePublic && !wasPublic && isWritten(namedRows))
  ) {
    changes.body = toSavedBody(savedEntry, toSavedRows(namedRows, tags), values.hides_cover);
  }

  return changes;
}

interface SaveableOptions {
  // Which fields were made from which
  origins?: Record<string, string>;
  // Cancel goes back to an entry without a name
  isNameless?: boolean;
}

// The same work without what can't be saved as it is, like a title that's too long: those parts
// stay as they were saved last.
export function getSaveableWork(work: LoreWork, { origins = {}, isNameless = false }: SaveableOptions = {}): LoreWork {
  const { values, savedEntry, savedRows } = work;
  const saved = toLoreFormValues(savedEntry, savedRows);
  const wrongNames = Object.keys(validateLore(values, work.rows)) as (keyof LoreValues)[];
  const saveable = { ...values, ...Object.fromEntries(wrongNames.map((name) => [name, saved[name]])) };
  // Otherwise an entry never loses its name
  if (isBlank(values.title) && (!isNameless || savedEntry.is_public)) saveable.title = saved.title;

  const rows = withSavedLines(work.rows, savedRows);
  if (getLengthError(rows)) {
    const { tagsText, hides_cover } = saved;
    // What was hidden since doesn't wait until the text is short enough
    const rowsBefore = hideLikeIn(work.rows, savedRows, origins);
    return { ...work, values: { ...saveable, tagsText, hides_cover }, rows: rowsBefore };
  }

  return { ...work, values: saveable, rows };
}

// The version that's saved as soon as these changes are
export function withSavedChanges(work: LoreWork, changes: LorePayload): LoreWork {
  const { body, ...others } = changes;
  const savedEntry = { ...work.savedEntry, ...others } as LoreDetails;
  if (!isObject(body)) return { ...work, savedEntry };

  const stored = Object.fromEntries(Object.entries(body).filter(([key]) => key !== "whole"));
  const storedRows = readList(stored.rows) as StoredRow[];
  const hasHidden = storedRows.flat().some(isHiddenField);
  const shownRows = storedRows.map((row) => row.filter((field) => !isHiddenField(field))).filter((row) => row.length > 0);
  const hiddenTags = work.rows.flat().find((field) => field.type === "tags" && isHiddenField(field));
  // They stand in their field
  const tags = parseTags(work.values.tagsText);
  const savedRows = hiddenTags
    ? work.rows.map((row) => row.map((field) => (field === hiddenTags ? withKeys(field, { tags }) : field)))
    : work.rows;

  return {
    ...work,
    savedEntry: {
      ...savedEntry,
      body: (hasHidden ? { ...stored, rows: shownRows } : stored) as LoreDetails["body"],
      whole: hasHidden ? { body: stored as NonNullable<LoreDetails["body"]> } : null,
      hides_cover: work.values.hides_cover,
    },
    savedRows,
  };
}
