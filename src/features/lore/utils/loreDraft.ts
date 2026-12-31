import type { LoreDetails } from "../services/loreService.ts";
import { changeFields, startHistory } from "./fieldHistory.ts";
import type { FieldHistory } from "./fieldHistory.ts";
import { getFollowedValues, hasSameWords, toLoreFormValues } from "./loreChanges.ts";
import type { LoreValues } from "./loreValidation.ts";
import { isObject, readList, readText } from "./readJson.ts";
import type { JsonObject } from "./readJson.ts";
import { createField, getNewlyHidden, getStoredRows, isHiddenField, toSavedRows } from "./storedFields.ts";
import type { StoredField, StoredRow } from "./storedFields.ts";
import { parseTags } from "./tags.ts";

// An entry that isn't saved yet, as this browser keeps it
export interface LoreDraft {
  // The version its writer opened, with its fields. The words are saved over this one.
  openedEntry: LoreDetails;
  openedRows: StoredRow[];
  rows: StoredRow[];
  values: LoreValues;
  // As the entry stood when this page last followed it, for example after a rename in the sidebar
  known: LoreValues;
  // Which fields were made from which, and whether removed tags were hidden: so nothing that was
  // hidden comes back for everybody
  origins: Record<string, string>;
  hidesTags: boolean;
}

// How the editor of an entry begins
export interface LoreOpening {
  openedEntry: LoreDetails;
  openedRows: StoredRow[];
  history: FieldHistory;
  values: LoreValues;
  hidesTags: boolean;
  // The field to write in at once
  firstField: StoredField | null;
  // Whether unsaved words came back
  isDraft: boolean;
  // Saved somewhere else since these words were written
  newerEntry: LoreDetails | null;
  hasNewlyHidden: boolean;
}

function isField(field: unknown): field is StoredField {
  return isObject(field) && typeof field.id === "string" && typeof field.type === "string";
}

function readRows(value: unknown): StoredRow[] {
  return readList(value)
    .map((row) => readList(row).filter(isField))
    .filter((row) => row.length > 0);
}

// What an older version of Lorelight didn't know yet is taken from the entry
function readValues(value: unknown, current: LoreValues): LoreValues {
  const saved: JsonObject = isObject(value) ? value : {};
  const known = Object.entries(current).filter(([name, now]) => typeof saved[name] === typeof now);
  return { ...current, ...Object.fromEntries(known.map(([name]) => [name, saved[name]])) };
}

// `content`: from the browser's storage, where anything could stand
export function readLoreDraft(content: unknown, entry: LoreDetails): LoreDraft | null {
  if (!isObject(content) || !isObject(content.openedEntry)) return null;

  const openedEntry = content.openedEntry as unknown as LoreDetails;
  if (openedEntry.id !== entry.id || typeof openedEntry.updated_at !== "string") return null;
  if (![content.rows, content.openedRows, openedEntry.tags].every(Array.isArray)) return null;
  if (!isObject(openedEntry.project)) return null;

  const origins = Object.entries(isObject(content.origins) ? content.origins : {});
  const openedRows = readRows(content.openedRows);
  return {
    openedEntry,
    openedRows,
    rows: readRows(content.rows),
    values: readValues(content.values, toLoreFormValues(entry, openedRows)),
    known: readValues(content.known, toLoreFormValues(openedEntry, openedRows)),
    origins: Object.fromEntries(origins.map(([id, origin]) => [id, readText(origin)])),
    hidesTags: content.hidesTags === true,
  };
}

// The database gives back the keys of an object in its own order
function toComparable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(toComparable);
  if (!isObject(value)) return value;
  const keys = Object.keys(value).sort();
  return Object.fromEntries(keys.map((key) => [key, toComparable(value[key])]));
}

// The answer to a save can get lost, for example when the tab was closed while it was on its way
function isAlreadySaved(rows: StoredRow[], values: LoreValues, entry: LoreDetails) {
  const savedRows = getStoredRows(entry);
  const savedValues = toLoreFormValues(entry, savedRows);
  const names = Object.keys(savedValues) as (keyof LoreValues)[];
  const toWords = (someRows: StoredRow[], tagsText: string) => {
    const tags = someRows.flat().some(({ type }) => type === "tags") ? parseTags(tagsText) : [];
    return JSON.stringify(toComparable([toSavedRows(someRows, tags), tags]));
  };

  return (
    names.every((name) => name === "tagsText" || values[name] === savedValues[name]) &&
    toWords(rows, values.tagsText) === toWords(savedRows, savedValues.tagsText)
  );
}

function openSaved(entry: LoreDetails, begin: boolean): LoreOpening {
  const openedRows = getStoredRows(entry);
  const firstField = openedRows.length === 0 && begin ? createField("text") : null;
  return {
    openedEntry: entry,
    openedRows,
    history: startHistory(firstField ? [[firstField]] : openedRows),
    values: toLoreFormValues(entry, openedRows),
    hidesTags: false,
    firstField,
    isDraft: false,
    newerEntry: null,
    hasNewlyHidden: false,
  };
}

// As if the page had stayed open all the time. `begin`: the writer pressed "Begin writing…" on an
// entry without fields.
export function openEntry(entry: LoreDetails, content: unknown, begin: boolean): LoreOpening {
  const draft = readLoreDraft(content, entry);
  if (!draft) return openSaved(entry, begin);

  const { openedEntry, openedRows, origins } = draft;
  const now = toLoreFormValues(entry, openedRows);
  const followed = { ...draft.values, ...getFollowedValues(draft.values, draft.known, now) };
  // Words that come back never let others read more than they can now: to make the entry public, or
  // to show a hidden field, its writer presses the button again
  const values = { ...followed, is_public: entry.is_public && followed.is_public };
  const savedRows = getStoredRows(entry);
  const isNewer = !hasSameWords(entry, openedEntry);
  const newlyHidden = isNewer ? getNewlyHidden(openedRows, savedRows) : [];
  const hidden = [...savedRows.flat().filter(isHiddenField), ...newlyHidden];
  const history = changeFields({ ...startHistory(draft.rows), origins }, { type: "hideAll", fields: hidden });
  if (isAlreadySaved(history.rows, values, entry)) return openSaved(entry, begin);

  return {
    openedEntry,
    openedRows,
    history,
    values,
    hidesTags: draft.hidesTags || hidden.some(({ type }) => type === "tags"),
    firstField: null,
    isDraft: true,
    newerEntry: isNewer ? entry : null,
    hasNewlyHidden: newlyHidden.length > 0,
  };
}
