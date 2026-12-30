import type { Json } from "../../../lib/database.types.ts";
import { isBlank } from "../../../shared/utils/cleanText.ts";
import { isHttpUrl } from "../../../shared/utils/validators.ts";
import { getBodyWords } from "./bodyWords.ts";
import { getFieldSymbol, getFieldTone } from "./fieldStyle.ts";
import type { SymbolName, Tone } from "./fieldStyle.ts";
import { isObject, readList, readNumber, readText } from "./readJson.ts";
import type { JsonObject } from "./readJson.ts";
import { getMentionedIds, isRichTextEmpty, readLoreId, readRichText, readTextAlign, toRichText } from "./richText.ts";
import type { TextAlign, TextBlock } from "./richText.ts";
import { getPictureWidth } from "./rowLayout.ts";
import type { FieldLayout, PicturePlace } from "./rowLayout.ts";
import { formatStoryDate, readStoryDate, toDateTime } from "./storyDate.ts";
import { getTextSpacing } from "./textSpacing.ts";
import type { TextSpacing } from "./textSpacing.ts";

export interface TableCell {
  isHeading: boolean;
  columns: number;
  rows: number;
  blocks: TextBlock[];
}

interface FieldPlace {
  // Only its writer gets it
  isHidden: boolean;
  textAlign?: TextAlign;
  // Its share of a row with several fields
  share?: number;
  rowAlign?: "middle" | "bottom";
}

export type LoreField = FieldPlace &
  (
    | { type: "text"; blocks: TextBlock[]; spacing: TextSpacing }
    | { type: "highlight"; blocks: TextBlock[]; spacing: TextSpacing; tone: Tone; symbol: SymbolName }
    | { type: "spoiler"; label: string; blocks: TextBlock[]; spacing: TextSpacing; tone: Tone }
    | { type: "quote"; value: string; credit: string; tone: Tone }
    // Numbers and dates too: a name and a value. dateTime only for dates.
    | { type: "detail"; label: string; value: string; isDate: boolean; dateTime?: string }
    | ({ type: "image"; url: string; alt: string; caption: string } & PicturePlace)
    | { type: "table"; rows: TableCell[][] }
    | { type: "link"; loreId: string | null; label: string }
    | { type: "divider"; tone: Tone; symbol: SymbolName }
    | { type: "tags"; tags: string[] }
  );

export type LoreRow = LoreField[];

// What an entry's fields are read from
export interface EntryWords {
  description: string;
  tags: string[];
  body: Json | null;
}

interface WithHiddenFields {
  // Only its writer gets it, and only while something is hidden
  whole: { body: Json } | null;
}

// The entry as its writer reads it. Everybody else has no `whole`, and gets the entry as it is.
export function withHiddenFields<Entry extends EntryWords & WithHiddenFields>(entry: Entry): Entry {
  return entry.whole ? { ...entry, body: entry.whole.body } : entry;
}

export function readTable(doc: unknown): TableCell[][] {
  const [table] = isObject(doc) ? readList(doc.content) : [];
  if (!isObject(table) || table.type !== "table") return [];

  return readList(table.content)
    .filter(isObject)
    .filter((row) => row.type === "tableRow")
    .map((row) =>
      readList(row.content)
        .filter(isObject)
        .filter((cell) => cell.type === "tableCell" || cell.type === "tableHeader")
        .map((cell) => {
          const attrs = isObject(cell.attrs) ? cell.attrs : {};
          return {
            isHeading: cell.type === "tableHeader",
            columns: Math.round(readNumber(attrs.colspan, 1, 20) ?? 1),
            rows: Math.round(readNumber(attrs.rowspan, 1, 100) ?? 1),
            blocks: readRichText(cell),
          };
        }),
    )
    .filter((cells) => cells.length > 0);
}

function readPlace(field: JsonObject): FieldPlace {
  const cell = isObject(field.cell) ? field.cell : {};

  return {
    // The database's own rule: anything but false hides it
    isHidden: "hidden" in field && field.hidden !== false,
    textAlign: readTextAlign(field.textAlign),
    share: readNumber(cell.width, 1, 100),
    rowAlign: cell.align === "middle" || cell.align === "bottom" ? cell.align : undefined,
  };
}

function readPicturePlace(field: JsonObject): PicturePlace {
  return {
    width: getPictureWidth(field),
    side: field.side === "start" || field.side === "end" ? field.side : undefined,
    place: field.place === "center" || field.place === "end" ? field.place : "start",
  };
}

// For the editor, where a field has its place even before something is written in it
export function readFieldLayout(field: JsonObject): FieldLayout & FieldPlace {
  const isDate = field.type === "date";
  return {
    ...readPlace(field),
    ...(field.type === "image" && readPicturePlace(field)),
    type: isDate || field.type === "number" ? "detail" : readText(field.type),
    isDate,
  };
}

// Null for a field with nothing to show, and for a kind this version doesn't know
export function readField(field: unknown, entryTags: string[]): LoreField | null {
  if (!isObject(field)) return null;

  const place = readPlace(field);
  const label = readText(field.label);
  const value = readText(field.value);
  const tone = getFieldTone(field);

  switch (field.type) {
    case "text":
    case "highlight":
    case "spoiler": {
      const blocks = readRichText(field.content);
      const spacing = getTextSpacing(field.spacing);
      const isEmpty = isRichTextEmpty(blocks);

      if (field.type === "spoiler") {
        return isEmpty && isBlank(label)
          ? null
          : { ...place, type: "spoiler", label, blocks, spacing, tone };
      }
      if (isEmpty) return null;
      return field.type === "text"
        ? { ...place, type: "text", blocks, spacing }
        : { ...place, type: "highlight", blocks, spacing, tone, symbol: getFieldSymbol(field) };
    }

    case "quote": {
      const credit = readText(field.credit);
      return isBlank(value) && isBlank(credit)
        ? null
        : { ...place, type: "quote", value, credit, tone };
    }

    case "detail":
    case "number":
      return isBlank(value) ? null : { ...place, type: "detail", label, value, isDate: false };

    case "date": {
      // The value holds the date in words. Without them the database takes the field for an unused one.
      if (isBlank(value)) return null;
      const date = readStoryDate(field.date);
      return date
        ? { ...place, type: "detail", label, value: formatStoryDate(date), isDate: true, dateTime: toDateTime(date) }
        : { ...place, type: "detail", label, value, isDate: true };
    }

    case "image": {
      const url = readText(field.url);
      if (!isHttpUrl(url)) return null;
      return {
        ...place,
        type: "image",
        url,
        alt: readText(field.alt),
        caption: readText(field.caption),
        ...readPicturePlace(field),
      };
    }

    case "table": {
      const rows = readTable(field.content);
      const isEmpty = rows.every((cells) => cells.every((cell) => isRichTextEmpty(cell.blocks)));
      return isEmpty ? null : { ...place, type: "table", rows };
    }

    case "link": {
      const target = isObject(field.target) ? field.target : {};
      const loreId = readLoreId(target.kind, target.id);
      return loreId || !isBlank(label) ? { ...place, type: "link", loreId, label } : null;
    }

    case "divider":
      return { ...place, type: "divider", tone, symbol: getFieldSymbol(field) };

    case "tags": {
      // Only hidden tags stand in the field itself. The entry's own have passed the database's rules.
      const tags = place.isHidden ? readList(field.tags).map(readText).filter(Boolean) : entryTags;
      return tags.length > 0 ? { ...place, type: "tags", tags } : null;
    }

    default:
      return null;
  }
}

// The entry's fields, row by row, ready to be shown
export function getEntryRows({ description, tags, body }: EntryWords): LoreRow[] {
  if (body === null) {
    const place = { isHidden: false };
    const rows: LoreRow[] = [];
    if (!isBlank(description)) {
      rows.push([{ ...place, type: "text", blocks: toRichText(description), spacing: {} }]);
    }
    if (tags.length > 0) {
      rows.push([{ ...place, type: "tags", tags }]);
    }
    return rows;
  }

  return readList(isObject(body) ? body.rows : null)
    .map((row) => readList(row).flatMap((field) => readField(field, tags) ?? []))
    .filter((row) => row.length > 0);
}

// For the reading time and the page's direction
export function getEntryWords({ description, body }: EntryWords) {
  return body === null ? description : getBodyWords(body);
}

// The other entries that these fields link to or mention
export function getLinkedIds(rows: LoreRow[]) {
  const ids = rows.flat().flatMap((field) => {
    if (field.type === "link") return field.loreId ? [field.loreId] : [];
    if (field.type === "table") return field.rows.flat().flatMap((cell) => getMentionedIds(cell.blocks));
    return "blocks" in field ? getMentionedIds(field.blocks) : [];
  });

  return [...new Set(ids)];
}
