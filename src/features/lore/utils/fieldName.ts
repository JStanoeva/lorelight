import { FIELD_KINDS } from "../constants/fieldKinds.ts";
import { isObject, readList, readText } from "./readJson.ts";
import type { StoredField, StoredRow } from "./storedFields.ts";

const HAS_NAME = ["detail", "number", "date", "link"];

// "text", or "detail Age"
export function getFieldKind(field: StoredField) {
  const kind = FIELD_KINDS.find(({ type }) => type === field.type)?.label.toLowerCase() ?? "field";
  return HAS_NAME.includes(field.type) ? `${kind} ${readText(field.label)}`.trim() : kind;
}

function getFirstLine(node: unknown): string {
  if (!isObject(node)) return "";

  const attrs = isObject(node.attrs) ? node.attrs : {};
  let line = readText(node.type === "mention" ? attrs.label : node.text).trim();
  for (const child of readList(node.content)) {
    if (line) break;
    line = getFirstLine(child);
  }
  return line;
}

// What a screen reader calls it. The first words tell it from the others of its kind.
export function getFieldName(field: StoredField) {
  const kind = getFieldKind(field);
  if (HAS_NAME.includes(field.type)) return kind;

  const lines = [field.label, field.value, field.caption, field.alt].map((line) => readText(line).trim());
  const line = lines.find(Boolean) ?? getFirstLine(field.content);
  const words = line.slice(0, 60).split(/\s+/).slice(0, 5).join(" ");
  return `${kind} ${words}`.trim();
}

// Said after a move, for people who don't see where it went
export function describePlace(rows: StoredRow[], id: string) {
  const index = rows.findIndex((row) => row.some((field) => field.id === id));
  const row = rows[index] ?? [];
  const column = row.findIndex((field) => field.id === id);
  const place = `row ${index + 1} of ${rows.length}`;
  return row.length > 1 ? `${place}, ${column + 1} of ${row.length} beside each other` : place;
}
