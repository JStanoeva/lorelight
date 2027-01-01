import { cleanText } from "../../../shared/utils/cleanText.ts";
import { countCharacters } from "../../../shared/utils/validators.ts";
import { withKeys } from "./arrangeFields.ts";
import { LORE_CHARACTERS_MAX } from "./loreValidation.ts";
import { readText } from "./readJson.ts";
import type { StoredField, StoredRow } from "./storedFields.ts";
import { isNumber } from "./valueType.ts";

const NAME_MAX = 45;
const LINE_MAX = 150;

// The longest the lines of a field can get, in characters. A quotation is as long as its writer likes.
const LINE_LIMITS: Record<string, Record<string, number> | undefined> = {
  spoiler: { label: 160 },
  quote: { value: LORE_CHARACTERS_MAX, credit: LINE_MAX },
  detail: { label: NAME_MAX, value: LINE_MAX },
  number: { label: NAME_MAX, value: LINE_MAX },
  date: { label: NAME_MAX },
  image: { caption: 300 },
};

export function getLineLimit({ type }: StoredField, key: string) {
  return LINE_LIMITS[type]?.[key] ?? LORE_CHARACTERS_MAX;
}

export function getLineError(field: StoredField, key: string) {
  const value = readText(field[key]);
  const limit = getLineLimit(field, key);
  if (countCharacters(cleanText(value)) > limit) {
    return `This can be at most ${limit.toLocaleString("en-US")} characters.`;
  }
  if (field.type === "number" && key === "value" && !isNumber(value)) {
    return "Enter a number, like 27 or 12.5. For words, change its type to Text.";
  }
  return undefined;
}

// Lines that can't be saved as they are, as they were saved last. The others stay the same objects.
export function withSavedLines(rows: StoredRow[], savedRows: StoredRow[]) {
  const savedFields = new Map(savedRows.flat().map((field) => [field.id, field]));

  const saveable = rows.map((row) => {
    const fields = row.map((field) => {
      const wrongKeys = Object.keys(LINE_LIMITS[field.type] ?? {}).filter((key) => getLineError(field, key));
      const saved = savedFields.get(field.id);
      return wrongKeys.length > 0
        ? withKeys(field, Object.fromEntries(wrongKeys.map((key) => [key, saved?.[key]])))
        : field;
    });
    return fields.some((field, index) => field !== row[index]) ? fields : row;
  });
  return saveable.some((row, index) => row !== rows[index]) ? saveable : rows;
}
