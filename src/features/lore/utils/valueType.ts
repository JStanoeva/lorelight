import { isBlank } from "../../../shared/utils/cleanText.ts";
import { withKeys } from "./arrangeFields.ts";
import { readText } from "./readJson.ts";
import type { StoredField } from "./storedFields.ts";
import { formatStoryDate, parseStoryDate, toStoredDate } from "./storyDate.ts";

// A name with a value, and what the value is
export const VALUE_TYPES = ["detail", "number", "date"];

// In the digits and with the signs of any language: 27, -12.50, 1,204 or ٢٧. It can be half typed.
const NUMBER = /^[+\-−±]?[.,٫]?(\p{N}+([.,٫٬'’\p{Zs}]\p{N}+)*[.,٫]?)?$/u;

export function isNumber(text: string) {
  return NUMBER.test(text.replace(/\p{Cf}/gu, "").trim());
}

// The same field with another kind of value. null when its value isn't one of that kind, because
// nothing that was written gets lost here.
export function withValueType(field: StoredField, type: string): StoredField | null {
  const value = readText(field.value).trim();
  const date = type === "date" ? parseStoryDate(value) : null;
  const isFitting = type === "detail" || (type === "number" ? isNumber(value) : date !== null);
  const isEmpty = isBlank(value);
  if (!isEmpty && !isFitting) return null;

  // With an id of its own, so Ctrl+Z brings the other one back
  const changed = { ...field, id: crypto.randomUUID(), type };
  return withKeys(changed, {
    value: date ? formatStoryDate(date) : isEmpty ? undefined : value,
    date: date ? toStoredDate(date) : undefined,
  });
}
