import { isBlank } from "../../../shared/utils/cleanText.ts";
import { isObject, readNumber, readText } from "./readJson.ts";
import type { JsonObject } from "./readJson.ts";
import { getPictureWidth, PICTURE_WIDTH_MIN } from "./rowLayout.ts";
import type { StoredField, StoredRow } from "./storedFields.ts";

// The most fields that fit beside each other
export const ROW_MAX = 4;

// Where a field goes, seen from another one: a row of its own above or below that one's row, into
// that row, or into its place. A picture can also stand beside the text below it.
export type Destination = "above" | "below" | "before" | "after" | "swap" | "wrapStart" | "wrapEnd";
export type FieldStep = "up" | "down" | "back" | "forward" | "joinAbove" | "joinBelow" | "alone";
export type PictureSpot = "start" | "center" | "end" | "wrapStart" | "wrapEnd" | "full";
export type RowAlign = "top" | "middle" | "bottom";

export type InsertPoint =
  | { at: "start" }
  | { at: "end" }
  // Under the row of this field
  | { at: "below"; id: string }
  // Between the two halves of this text, or in its place and before what follows
  | { at: "cursor"; id: string; halves: FieldHalves };

export type FieldHalves = [StoredField | null, StoredField];

function findRow(rows: StoredRow[], id: string) {
  return rows.findIndex((row) => row.some((field) => field.id === id));
}

function hasSameOrder(rows: StoredRow[], others: StoredRow[]) {
  const getOrder = (list: StoredRow[]) => JSON.stringify(list.map((row) => row.map((field) => field.id)));
  return getOrder(rows) === getOrder(others);
}

function changeField(rows: StoredRow[], id: string, change: (field: StoredField) => StoredField) {
  return rows.map((row) =>
    row.some((field) => field.id === id) ? row.map((field) => (field.id === id ? change(field) : field)) : row,
  );
}

// undefined takes a key away
export function withKeys(field: StoredField, changes: JsonObject): StoredField {
  const entries = Object.entries({ ...field, ...changes }).filter(([, value]) => value !== undefined);
  return { ...Object.fromEntries(entries), id: field.id, type: field.type };
}

function withCell(field: StoredField, changes: JsonObject) {
  const cell = { ...(isObject(field.cell) && field.cell), ...changes };
  const entries = Object.entries(cell).filter(([, value]) => value !== undefined);
  return withKeys(field, { cell: entries.length > 0 ? Object.fromEntries(entries) : undefined });
}

// The shares of a row

export function getSmallestShare(count: number) {
  if (count === 2) return 25;
  return count === 3 ? 20 : 16;
}

const getTotal = (numbers: number[]) => numbers.reduce((total, number) => total + number, 0);

// How much of its row each field takes, 100 in all. Like on the reading page, they're equal unless
// every field has a width.
export function getShares(row: StoredRow) {
  const widths = row.map(({ cell }) => (isObject(cell) ? readNumber(cell.width, 1, 100) : undefined));
  const shares = widths.map((width) => (widths.includes(undefined) ? 1 : (width ?? 1)));
  return shares.map((share) => (share * 100) / getTotal(shares));
}

// Gives out the space in proportion, but nobody gets less than the smallest share
function spread(shares: number[], space: number, smallest: number): number[] {
  const spreadShares = shares.map((share) => (share * space) / getTotal(shares));
  const narrow = spreadShares.findIndex((share) => share < smallest - 0.01);
  if (narrow === -1 || shares.length === 1) return spreadShares;

  return spread(shares.toSpliced(narrow, 1), space - smallest, smallest).toSpliced(narrow, 0, smallest);
}

function withShares(row: StoredRow, shares: number[]) {
  const isEven = Math.max(...shares) - Math.min(...shares) < 0.1;
  return row.map((field, index) => withCell(field, { width: isEven ? undefined : Math.round(shares[index] * 100) / 100 }));
}

function withoutCell(field: StoredField) {
  return withCell(field, { width: undefined, align: undefined });
}

// The others grow into its place
function leaveRow(row: StoredRow, id: string) {
  const others = row.filter((field) => field.id !== id);
  if (others.length <= 1) return others.map(withoutCell);

  const shares = getShares(row).filter((_, index) => row[index].id !== id);
  return withShares(others, spread(shares, 100, getSmallestShare(others.length)));
}

// The new one gets an equal share, and the others keep their proportions
function joinRow(row: StoredRow, field: StoredField, index: number) {
  const count = row.length + 1;
  const share = 100 / count;
  const shares = spread(getShares(row), 100 - share, getSmallestShare(count));
  return withShares(row.toSpliced(index, 0, field), shares.toSpliced(index, 0, share));
}

// Moving. Whatever isn't possible gives back the same rows.

function swapFields(rows: StoredRow[], id: string, otherId: string) {
  const field = rows.flat().find((item) => item.id === id);
  const other = rows.flat().find((item) => item.id === otherId);
  if (!field || !other || field === other) return rows;

  // In one row each keeps its width. Between rows each gets the other's place, width included.
  const isSameRow = findRow(rows, id) === findRow(rows, otherId);
  const intoPlaceOf = (item: StoredField, place: StoredField) =>
    isSameRow ? item : withKeys(item, { cell: place.cell });

  return rows.map((row) =>
    row.includes(field) || row.includes(other)
      ? row.map((item) => {
          if (item === field) return intoPlaceOf(other, field);
          return item === other ? intoPlaceOf(field, other) : item;
        })
      : row,
  );
}

export function placeField(rows: StoredRow[], id: string, anchorId: string, place: Destination): StoredRow[] {
  if (place === "swap") return swapFields(rows, id, anchorId);
  if (place === "wrapStart" || place === "wrapEnd") {
    return placePicture(placeField(rows, id, anchorId, "above"), id, place);
  }

  const from = findRow(rows, id);
  const to = findRow(rows, anchorId);
  const field = rows[from]?.find((item) => item.id === id);
  if (!field || to === -1) return rows;

  const others = rows.with(from, leaveRow(rows[from], id));
  if (place === "above" || place === "below") {
    const moved = others.toSpliced(place === "above" ? to : to + 1, 0, [withoutCell(field)]);
    const kept = moved.filter((row) => row.length > 0);
    return hasSameOrder(rows, kept) ? rows : kept;
  }

  if (from === to || rows[to].length >= ROW_MAX) return rows;
  const anchor = rows[to].findIndex((item) => item.id === anchorId);
  const joined = joinRow(rows[to], field, place === "before" ? anchor : anchor + 1);
  return others.with(to, joined).filter((row) => row.length > 0);
}

// The steps of the menu
export function moveField(rows: StoredRow[], id: string, step: FieldStep): StoredRow[] {
  const index = findRow(rows, id);
  if (index === -1) return rows;

  const row = rows[index];
  const column = row.findIndex((field) => field.id === id);
  const go = (anchor: StoredField | undefined, place: Destination) =>
    anchor ? placeField(rows, id, anchor.id, place) : rows;

  switch (step) {
    case "up":
      return go(rows[index - 1]?.[0], "above");
    case "down":
      return go(rows[index + 1]?.[0], "below");
    case "back":
      return go(row[column - 1], "swap");
    case "forward":
      return go(row[column + 1], "swap");
    case "joinAbove":
      return go(rows[index - 1]?.at(-1), "after");
    case "joinBelow":
      return go(rows[index + 1]?.[0], "before");
    case "alone":
      return go(row[column], column === 0 ? "above" : "below");
  }
}

// Adding and removing

export function insertField(rows: StoredRow[], field: StoredField, point: InsertPoint): StoredRow[] {
  if (point.at === "start") return [[field], ...rows];

  if (point.at !== "end") {
    const index = findRow(rows, point.id);
    if (index !== -1 && point.at === "below") return rows.toSpliced(index + 1, 0, [field]);
    if (index !== -1 && point.at === "cursor") {
      const [head, tail] = point.halves;
      // The row's widths, and who reads the field, can be newer than the halves
      const hidden = rows[index].find(({ id }) => id === point.id)?.hidden;
      const split = head
        ? changeField(rows, point.id, ({ cell }) => withKeys(head, { cell, hidden }))
        : removeField(rows, point.id);
      const next = split.length < rows.length ? index : index + 1;
      return split.toSpliced(next, 0, [field], [withKeys(withoutCell(tail), { hidden })]);
    }
  }

  // Tags at the end stay there
  const last = rows.at(-1);
  const end = last?.length === 1 && last[0].type === "tags" ? rows.length - 1 : rows.length;
  return rows.toSpliced(end, 0, [field]);
}

export function removeField(rows: StoredRow[], id: string) {
  const index = findRow(rows, id);
  return index === -1 ? rows : rows.with(index, leaveRow(rows[index], id)).filter((row) => row.length > 0);
}

// An entry has its tags only once
export function duplicateField(rows: StoredRow[], id: string, copyId: string) {
  const field = rows.flat().find((item) => item.id === id);
  if (!field || field.type === "tags") return rows;
  return insertField(rows, withoutCell({ ...field, id: copyId }), { at: "below", id });
}

// The two halves of a text that something is put between. New ids, because the editor of a text
// reads it only once.
export function splitField(field: StoredField, [head, tail]: readonly [unknown, unknown]): [StoredField, StoredField] {
  return [
    { ...field, id: crypto.randomUUID(), content: head },
    withKeys({ ...field, id: crypto.randomUUID(), content: tail }, { label: undefined }),
  ];
}

// The same around a divider. With nothing after it, writing goes on in a plain text. The title of a
// spoiler stays with its first words, or alone when there are none.
export function divideField(field: StoredField, { head, tail }: { head?: unknown; tail?: unknown }): FieldHalves {
  const [first, second] = splitField(field, [head, tail]);
  if (tail) {
    return head ? [first, second] : [null, withKeys(second, { label: field.label })];
  }

  const next = withKeys({ ...second, type: "text" }, { tone: undefined, mark: undefined });
  return [head || !isBlank(readText(field.label)) ? withKeys(first, {}) : null, next];
}

// Another field in its place
export function replaceField(rows: StoredRow[], id: string, field: StoredField) {
  return changeField(rows, id, () => field);
}

// Looks

// undefined: as fields of its kind usually look
export function styleField(rows: StoredRow[], id: string, styles: JsonObject) {
  const field = rows.flat().find((item) => item.id === id);
  const isChanged = field && Object.entries(styles).some(([key, value]) => field[key] !== value);
  return isChanged ? changeField(rows, id, (item) => withKeys(item, styles)) : rows;
}

// Sizes

// `width`: its share of the row or, for a picture alone in its row, of the page. `side`: where a
// picture goes that was as wide as the page until now, with the text beside it.
export function resizeField(rows: StoredRow[], id: string, width: number, side: "start" | "end" = "start") {
  const index = findRow(rows, id);
  const row = rows[index] ?? [];
  const column = row.findIndex((field) => field.id === id);

  if (row.length > 1) {
    const smallest = getSmallestShare(row.length);
    const share = Math.max(smallest, Math.min(width, 100 - smallest * (row.length - 1)));
    const others = getShares(row).toSpliced(column, 1);
    return rows.with(index, withShares(row, spread(others, 100 - share, smallest).toSpliced(column, 0, share)));
  }

  if (row[column]?.type !== "image") return rows;
  return changeField(rows, id, (field) => {
    const rounded = Math.round(Math.max(PICTURE_WIDTH_MIN, Math.min(width, 100)));
    const isPlaced = field.side !== undefined || field.place !== undefined;
    return withKeys(field, { width: rounded === 100 ? undefined : rounded, ...(!isPlaced && { side }) });
  });
}

export function alignField(rows: StoredRow[], id: string, align: RowAlign) {
  return changeField(rows, id, (field) => withCell(field, { align: align === "top" ? undefined : align }));
}

export function placePicture(rows: StoredRow[], id: string, spot: PictureSpot): StoredRow[] {
  const row = rows[findRow(rows, id)];
  if (row?.find((field) => field.id === id)?.type !== "image") return rows;

  const isLast = row.at(-1)?.id === id;
  const ownRow = row.length > 1 ? placeField(rows, id, id, spot === "full" && isLast ? "below" : "above") : rows;

  return changeField(ownRow, id, (field) => {
    const width = getPictureWidth(field);
    if (spot === "full") return withKeys(field, { width: undefined, side: undefined, place: undefined });
    if (spot === "wrapStart" || spot === "wrapEnd") {
      // Beside a wider one there's no room for a readable line
      return withKeys(field, {
        width: width <= 75 ? width : 42,
        side: spot === "wrapStart" ? "start" : "end",
        place: undefined,
      });
    }
    return withKeys(field, { width: width < 100 ? width : 60, side: undefined, place: spot });
  });
}
