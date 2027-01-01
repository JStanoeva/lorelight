import type { Json } from "../../../lib/database.types.ts";
import { cleanText, isBlank, toStorableText } from "../../../shared/utils/cleanText.ts";
import { toFullAddress } from "./linkAddress.ts";
import { withHiddenFields } from "./loreBody.ts";
import type { EntryWords } from "./loreBody.ts";
import { isObject, readList, readText } from "./readJson.ts";
import type { JsonObject } from "./readJson.ts";
import { formatStoryDate, readStoryDate } from "./storyDate.ts";

// A field while it's written is the stored JSON itself. So whatever the editor can't change, or
// doesn't know, is saved again just as it came.
export type StoredField = JsonObject & { id: string; type: string };
export type StoredRow = StoredField[];

type WholeEntry = EntryWords & { whole: { body: Json } | null };

const TEXT_TYPES = ["text", "highlight", "spoiler", "table"];
const LIST_NODES = ["bulletList", "orderedList", "listItem"];
const TABLE_NODES = ["table", "tableRow", "tableHeader", "tableCell"];
const TEXT_NODES = ["doc", "paragraph", "heading", ...LIST_NODES, ...TABLE_NODES, "text", "hardBreak"];

export function createField(type: string, values: JsonObject = {}): StoredField {
  return { ...values, id: crypto.randomUUID(), type };
}

export function isHiddenField(field: StoredField) {
  return "hidden" in field && field.hidden !== false;
}

export function hasTagsField(rows: StoredRow[]) {
  return rows.flat().some((field) => field.type === "tags");
}

// Lore from before there were fields has one paragraph for each line
function toTextContent(text: string) {
  return {
    type: "doc",
    content: text
      .split(/\r\n?|\n/)
      .map((line) => ({ type: "paragraph", ...(line && { content: [{ type: "text", text: line }] }) })),
  };
}

// The fields as their writer opens them, hidden ones too
export function getStoredRows(entry: WholeEntry): StoredRow[] {
  const { description, tags, body } = withHiddenFields(entry);
  const ids = new Set<string>();

  function readField(field: JsonObject): StoredField {
    const id = readText(field.id);
    const ownId = id && !ids.has(id) ? id : crypto.randomUUID();
    ids.add(ownId);
    return { ...field, id: ownId, type: readText(field.type) };
  }

  const rows = readList(isObject(body) ? body.rows : null)
    .map((row) => readList(row).filter(isObject).map(readField))
    .filter((row) => row.length > 0);

  // Always with the same ids, so an entry that's opened twice has the same fields
  if (body === null && !isBlank(description)) {
    rows.push([{ id: "description", type: "text", content: toTextContent(description) }]);
  }
  if (tags.length > 0 && !hasTagsField(rows)) {
    rows.push([{ id: "tags", type: "tags" }]);
  }

  return rows;
}

// Hidden tags stand in their field, all others in the entry's own column
export function getStoredTags(entry: WholeEntry, rows: StoredRow[]) {
  const hiddenTags = rows.flat().find((field) => field.type === "tags" && isHiddenField(field));
  return hiddenTags ? readList(hiddenTags.tags).map(readText).filter(Boolean) : entry.tags;
}

// What was open `before` and is hidden `now`, for words that are about to be saved over a newer version
export function getNewlyHidden(before: StoredRow[], now: StoredRow[]) {
  const fields = now.flat();
  const hidden = fields.filter(isHiddenField);
  // The half of a field, or one with another date, has a new id. Then everything that's gone counts.
  const hasNewOnes = hidden.some(({ id, type }) => type !== "tags" && !before.flat().some((field) => field.id === id));

  return before.flat().filter((field) => {
    if (isHiddenField(field)) return false;
    if (field.type === "tags") return hidden.some(({ type }) => type === "tags");
    return hidden.some(({ id }) => id === field.id) || (hasNewOnes && !fields.some(({ id }) => id === field.id));
  });
}

// Nothing but empty paragraphs, lists and cells. Anything unknown counts as something, and so does a
// mention.
export function isEmptyContent(node: unknown): boolean {
  if (node === undefined) return true;
  if (!isObject(node) || !TEXT_NODES.includes(readText(node.type))) return false;
  return isBlank(readText(node.text)) && readList(node.content).every(isEmptyContent);
}

function isEmptyField(field: StoredField, tags: string[]) {
  const isWithout = (...keys: string[]) => keys.every((key) => isBlank(readText(field[key])));

  switch (field.type) {
    case "text":
    case "highlight":
    case "table":
      return isEmptyContent(field.content);
    case "spoiler":
      return isEmptyContent(field.content) && isWithout("label");
    case "quote":
      return isWithout("value", "credit");
    // Without a value it stays, so that somebody can outline first and write later
    case "detail":
    case "number":
      return isWithout("label", "value");
    case "date":
      return isWithout("label", "value") && !isObject(field.date);
    case "image":
      return isWithout("url", "alt", "caption");
    case "link":
      return !isObject(field.target) && isWithout("label");
    case "tags":
      return tags.length === 0;
    default:
      return false;
  }
}

// A pasted link can come without its protocol. The editor takes it, but readers would only get words.
function cleanMark(mark: unknown): unknown {
  if (!isObject(mark) || mark.type !== "link" || !isObject(mark.attrs)) return mark;

  const address = toFullAddress(readText(mark.attrs.href));
  return address ? { ...mark, attrs: { ...mark.attrs, href: address } } : mark;
}

function cleanContent(node: unknown): unknown {
  if (!isObject(node)) return node;
  if (typeof node.text === "string") {
    const marks = Array.isArray(node.marks) && { marks: node.marks.map(cleanMark) };
    return { ...node, ...marks, text: toStorableText(node.text) };
  }
  if (node.type === "mention" && isObject(node.attrs)) {
    return { ...node, attrs: { ...node.attrs, label: cleanText(readText(node.attrs.label)) } };
  }
  if (!Array.isArray(node.content)) return node;

  // The editor couldn't open a text with an empty piece again
  const content = node.content.map(cleanContent).filter((child) => !isObject(child) || child.text !== "");
  return { ...node, content };
}

function cleanField(field: StoredField, tags: string[]): StoredField {
  const cleaned = { ...field };

  for (const key of ["label", "value", "credit", "alt", "caption"]) {
    if (typeof cleaned[key] === "string") cleaned[key] = cleanText(cleaned[key]);
  }
  if (TEXT_TYPES.includes(field.type)) {
    cleaned.content = cleanContent(field.content);
  }
  // Readers get the date itself, and the search and the database read its words
  const date = field.type === "date" && readStoryDate(field.date);
  if (date) {
    cleaned.value = formatStoryDate(date);
  }
  if (field.type === "tags") {
    delete cleaned.tags;
    if (isHiddenField(field)) cleaned.tags = tags;
  }

  return cleaned;
}

// What gets saved: without the fields that nothing was written into
export function toSavedRows(rows: StoredRow[], tags: string[]) {
  return rows
    .map((row) => row.filter((field) => !isEmptyField(field, tags)).map((field) => cleanField(field, tags)))
    .filter((row) => row.length > 0);
}

// `whole` tells the database which version these words were written over: it refuses them when
// there's a newer one
export function toSavedBody(entry: WholeEntry & { updated_at: string }, rows: StoredRow[], hidesCover: boolean) {
  const { body } = withHiddenFields(entry);
  const saved: JsonObject = { ...(isObject(body) && body), version: 1, rows, whole: entry.updated_at };
  if (hidesCover) {
    saved.cover = "none";
  } else if (saved.cover === "none") {
    delete saved.cover;
  }

  return saved as Json;
}
