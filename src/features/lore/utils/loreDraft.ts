import { getFingerprint } from "../../../shared/utils/fingerprint.ts";
import type { LoreDetails } from "../services/loreService.ts";
import { changeFields, getLineage, startHistory } from "./fieldHistory.ts";
import type { FieldHistory } from "./fieldHistory.ts";
import { followEntry, getFollowedValues, getWordsPrint, hasKnownWords, toLoreFormValues, toSavedTitle } from "./loreChanges.ts";
import type { LoreBase, LoreWork, SentWords } from "./loreChanges.ts";
import type { LoreValues } from "./loreValidation.ts";
import { isObject, readList, readText } from "./readJson.ts";
import type { JsonObject } from "./readJson.ts";
import { createField, getNewlyHidden, getStoredRows, hasTagsField, isHiddenField, toSavedRows } from "./storedFields.ts";
import type { StoredField, StoredRow } from "./storedFields.ts";
import { parseTags } from "./tags.ts";
import { isEffectivelyPublic } from "./visibility.ts";

// Words of an entry, with what has to be known about them so that nothing hidden comes back for
// everybody
export interface LoreWords {
  values: LoreValues;
  rows: StoredRow[];
  // Which fields were made from which
  origins: Record<string, string>;
  // Whether removed tags were hidden
  hidesTags: boolean;
  // Whether private entries are mentioned with the names that readers know. In the fields of a
  // private entry nobody has read them yet.
  hasReaderNames: boolean;
}

// What isn't saved yet, as this browser keeps it
export interface LoreDraft extends LoreWords, LoreWork {
  sent: SentWords[];
  // Whether its writer knew that others can read the entry
  hasReaders: boolean;
}

// An entry that's being edited, until its writer presses Done or Cancel
export interface LoreSession {
  // What Cancel goes back to
  start: LoreWords;
  // The fields as they stand on the page. The empty ones aren't saved.
  rows: StoredRow[];
  // The version that was known last. With other words, somebody has written somewhere else.
  known: LoreValues;
  print: string;
  sent: SentWords[];
}

// How the editor of an entry begins
export interface LoreOpening extends LoreBase {
  values: LoreValues;
  // Also holds the fields that Cancel goes back to
  history: FieldHistory;
  hidesTags: boolean;
  hasReaderNames: boolean;
  start: LoreWords;
  sent: SentWords[];
  // The field to write in at once
  firstField: StoredField | null;
  isDraft: boolean;
  // Unsaved words came back from a tab that was closed
  isRecovered: boolean;
  // The writer has to choose first: this version was saved somewhere else since these words were
  // written, or others can read the entry by now (isNewlyPublic)
  newerEntry: LoreDetails | null;
  isNewlyPublic: boolean;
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

function readWords(content: JsonObject, current: LoreValues, isRead: boolean): LoreWords {
  const origins = Object.entries(isObject(content.origins) ? content.origins : {});
  return {
    values: readValues(content.values, current),
    rows: readRows(content.rows),
    origins: Object.fromEntries(origins.map(([id, origin]) => [id, readText(origin)])),
    hidesTags: content.hidesTags === true,
    hasReaderNames: typeof content.hasReaderNames === "boolean" ? content.hasReaderNames : isRead,
  };
}

function readSent(value: unknown, current: LoreValues): SentWords[] {
  return readList(value)
    .filter(isObject)
    .map(({ print, values }) => ({ print: readText(print), values: readValues(values, current) }));
}

// `content`: from the browser's storage, where anything could stand
export function readLoreDraft(content: unknown, entry: LoreDetails): LoreDraft | null {
  if (!isObject(content)) return null;

  // Drafts from before entries saved themselves have the older names
  const { savedEntry: keptEntry = content.openedEntry, savedRows: keptRows = content.openedRows } = content;
  const savedEntry = keptEntry as LoreDetails | undefined;
  if (savedEntry?.id !== entry.id || typeof savedEntry.updated_at !== "string") return null;
  if (![content.rows, keptRows, savedEntry.tags].every(Array.isArray)) return null;
  if (!isObject(savedEntry.project)) return null;

  const savedRows = readRows(keptRows);
  const savedValues = toLoreFormValues(savedEntry, savedRows);
  const hasReaders = isEffectivelyPublic(savedEntry) && content.hasReaders !== false;
  return {
    ...readWords(content, savedValues, hasReaders),
    savedEntry,
    savedRows,
    sent: readSent(content.sent, savedValues),
    hasReaders,
  };
}

function readLoreSession(content: unknown, entry: LoreDetails): LoreSession | null {
  if (!isObject(content) || !isObject(content.start) || !Array.isArray(content.start.rows)) return null;

  const values = toLoreFormValues(entry, []);
  return {
    start: readWords(content.start, values, isEffectivelyPublic(entry)),
    rows: readRows(content.rows),
    known: readValues(content.known, values),
    print: readText(content.print),
    sent: readSent(content.sent, values),
  };
}

function getSavedWords(entry: LoreDetails, rows: StoredRow[]): LoreWords {
  return {
    values: toLoreFormValues(entry, rows),
    rows,
    origins: {},
    hidesTags: rows.flat().some((field) => field.type === "tags" && isHiddenField(field)),
    hasReaderNames: isEffectivelyPublic(entry),
  };
}

type LoreContent = Pick<LoreWords, "values" | "rows">;

// Whether both would be saved as the same thing
export function hasSameContent(some: LoreContent, others: LoreContent) {
  const [content, otherContent] = [some, others].map(({ values, rows }) => {
    const tags = hasTagsField(rows) ? parseTags(values.tagsText) : [];
    const others = { title: toSavedTitle(values), image_url: values.image_url.trim(), tagsText: tags };
    return getFingerprint([{ ...values, ...others }, toSavedRows(rows, tags)]);
  });
  return content === otherContent;
}

interface KeptWords {
  // Both from the browser's storage
  draft?: unknown;
  session?: unknown;
  // The writer pressed "Begin writing…" on an entry without fields
  begin?: boolean;
}

// As if the page had stayed open all the time
export function openEntry(entry: LoreDetails, kept: KeptWords = {}): LoreOpening {
  const entryRows = getStoredRows(entry);
  const saved = getSavedWords(entry, entryRows);
  const draft = readLoreDraft(kept.draft, entry);
  const session = readLoreSession(kept.session, entry);

  const known = session ? [...session.sent, { print: session.print, values: session.known }] : [];
  // A draft can come from another tab, so only what it knows itself counts for it
  const isOwn = draft ? hasKnownWords(entry, draft, draft.sent) : known.some(({ print }) => print === getWordsPrint(entry));
  const work = draft && followEntry(draft, entry, draft.sent);

  let start = saved;
  if (draft && work) {
    start = { ...getSavedWords(work.savedEntry, work.savedRows), hasReaderNames: draft.hasReaders };
  }
  // Cancel takes back neither what was written somewhere else nor a new name from the sidebar
  if (session && (isOwn || work)) {
    const { values } = session.start;
    const followed = getFollowedValues(values, session.known, saved.values, known);
    start = { ...session.start, values: { ...values, ...followed } };
  }
  const newlyHidden = work && !isOwn ? getNewlyHidden(work.savedRows, entryRows) : [];
  const [hidden, shown] = [true, false].map((isHidden) => entryRows.flat().filter((field) => isHiddenField(field) === isHidden));
  const origins = { ...start.origins, ...draft?.origins };
  // Made since the last save, from a field that isn't hidden there
  const made = (isOwn && draft ? draft.rows.flat() : []).filter(({ id }) => {
    const savedId = getLineage(origins, id).find((from) => entryRows.flat().some((field) => field.id === from));
    return shown.some((field) => field.id === savedId);
  });
  const history = changeFields(
    { ...startHistory(work?.rows ?? entryRows, start.rows), origins },
    { type: "hideAll", fields: [...hidden, ...newlyHidden], shown: [...shown, ...made] },
  );
  const beginning = { start, sent: draft?.sent ?? session?.sent ?? [], hasNewlyHidden: newlyHidden.length > 0 };

  if (draft && work && !hasSameContent({ values: work.values, rows: history.rows }, saved)) {
    const { values, savedEntry, savedRows } = work;
    // Written while nobody else could read them
    const isNewlyPublic = isEffectivelyPublic(entry) && !draft.hasReaders;
    return {
      ...beginning,
      values,
      savedEntry,
      savedRows,
      history,
      hidesTags: draft.hidesTags || [...hidden, ...newlyHidden].some(({ type }) => type === "tags"),
      hasReaderNames: draft.hasReaderNames,
      firstField: null,
      isDraft: true,
      isRecovered: session === null,
      newerEntry: isOwn && !isNewlyPublic ? null : entry,
      isNewlyPublic: isOwn && isNewlyPublic,
    };
  }

  const hasKeptRows = session !== null && hasSameContent({ values: saved.values, rows: session.rows }, saved);
  const rows = hasKeptRows ? session.rows : entryRows;
  const firstField = rows.length === 0 && kept.begin ? createField("text") : null;
  return {
    ...beginning,
    values: saved.values,
    savedEntry: entry,
    savedRows: entryRows,
    hidesTags: saved.hidesTags,
    hasReaderNames: saved.hasReaderNames,
    history: { ...history, rows: firstField ? [[firstField]] : rows },
    firstField,
    isDraft: false,
    isRecovered: false,
    newerEntry: null,
    isNewlyPublic: false,
    hasNewlyHidden: false,
  };
}
