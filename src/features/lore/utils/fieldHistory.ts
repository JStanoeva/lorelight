import { isBlank } from "../../../shared/utils/cleanText.ts";
import {
  alignField,
  duplicateField,
  insertField,
  moveField,
  placeField,
  placePicture,
  removeField,
  replaceField,
  resizeField,
  styleField,
} from "./arrangeFields.ts";
import type { Destination, FieldStep, InsertPoint, PictureSpot, RowAlign } from "./arrangeFields.ts";
import type { JsonObject } from "./readJson.ts";
import { isEmptyContent } from "./storedFields.ts";
import type { StoredField, StoredRow } from "./storedFields.ts";

const STEPS_MAX = 50;

// The keys that say where a field stands and how it looks. All others are its words.
const LOOK_KEYS = ["tone", "mark", "textAlign", "spacing"] as const;
const LAYOUT_KEYS: string[] = ["cell", "width", "side", "place", ...LOOK_KEYS];
// What somebody types. All other keys are chosen.
const TYPED_KEYS = ["content", "label", "value", "credit", "caption"];

// Whether words were typed, or taken back or brought again by the text they stand in
export type WordSource = "typed" | "undo" | "redo";

interface HistoryStep {
  rows: StoredRow[];
  hasTyped: boolean;
  // The fields that came with the step, as they were then
  added: StoredField[];
}

export interface FieldHistory {
  rows: StoredRow[];
  past: HistoryStep[];
  future: HistoryStep[];
  // Whether something was written since the last step. Then Ctrl+Z in a line of text belongs to the
  // browser, which takes back the words.
  hasTyped: boolean;
  // Dragging a corner changes a picture many times, but it's one step
  gesture: string | null;
  // Fields whose words were taken back, as they were before. When such a field is drawn anew, its
  // text has forgotten them.
  undone: Record<string, StoredField>;
  // Goes up when those words return, because the editor of a text reads them only once
  versions: Record<string, number>;
}

export interface FieldResize {
  type: "resize";
  id: string;
  width: number;
  // Where a picture goes that was as wide as the page until now
  side?: "start" | "end";
  gesture: string;
}

export interface FieldStyle {
  type: "style";
  id: string;
  // undefined takes one away
  styles: Partial<Record<(typeof LOOK_KEYS)[number], unknown>>;
  // Of a slider
  gesture?: string;
}

export type FieldMove =
  | { type: "duplicate"; id: string; copyId: string }
  | { type: "move"; id: string; step: FieldStep }
  | { type: "place"; id: string; anchorId: string; place: Destination }
  | { type: "align"; id: string; align: RowAlign }
  | { type: "picture"; id: string; spot: PictureSpot }
  // For a change of its words that belongs to a choice in its menu. With an id of its own, so Ctrl+Z
  // brings the other one back as it was.
  | { type: "replace"; id: string; field: StoredField };

export type Arrangement =
  | FieldMove
  | FieldResize
  | FieldStyle
  | { type: "insert"; field: StoredField; point: InsertPoint }
  | { type: "remove"; id: string };

export type FieldAction =
  | Arrangement
  // Words, a picture's address, a link
  | { type: "change"; id: string; changes: JsonObject; source?: WordSource }
  // Something was written outside of the fields, like the title
  | { type: "typed" }
  | { type: "undo" | "redo" };

export function startHistory(rows: StoredRow[]): FieldHistory {
  return { rows, past: [], future: [], hasTyped: false, gesture: null, undone: {}, versions: {} };
}

export function arrangeFields(rows: StoredRow[], action: Arrangement): StoredRow[] {
  switch (action.type) {
    case "insert":
      return insertField(rows, action.field, action.point);
    case "remove":
      return removeField(rows, action.id);
    case "duplicate":
      return duplicateField(rows, action.id, action.copyId);
    case "move":
      return moveField(rows, action.id, action.step);
    case "place":
      return placeField(rows, action.id, action.anchorId, action.place);
    case "resize":
      return resizeField(rows, action.id, action.width, action.side);
    case "style":
      return styleField(rows, action.id, action.styles);
    case "align":
      return alignField(rows, action.id, action.align);
    case "picture":
      return placePicture(rows, action.id, action.spot);
    case "replace":
      return replaceField(rows, action.id, action.field);
  }
}

// The rows as they stood in that step, but with the words as they are now. A removed field comes
// back with the words it had.
function restoreRows(rows: StoredRow[], current: StoredRow[]) {
  const currentFields = new Map(current.flat().map((field) => [field.id, field]));

  return rows.map((row) =>
    row.map((field) => {
      const now = currentFields.get(field.id);
      if (!now) return field;
      if (LAYOUT_KEYS.every((key) => now[key] === field[key])) return now;

      const words = Object.entries(now).filter(([key]) => !LAYOUT_KEYS.includes(key));
      return { ...field, ...Object.fromEntries(words) };
    }),
  );
}

function hasNewWords(field: StoredField, first: StoredField) {
  return TYPED_KEYS.some((key) => {
    const words = field[key];
    const isEmpty = typeof words === "string" ? isBlank(words) : isEmptyContent(words);
    return !isEmpty && JSON.stringify(words) !== JSON.stringify(first[key]);
  });
}

// Whether going back would take away a field that was written in since it came
export function isUndoBlocked({ rows, past }: FieldHistory) {
  const fields = rows.flat();
  return (past.at(-1)?.added ?? []).some((first) => {
    const field = fields.find(({ id }) => id === first.id);
    // The name of a link is chosen with its entry
    return field && field.type !== "link" && hasNewWords(field, first);
  });
}

function changeWords(state: FieldHistory, id: string, changes: JsonObject, source: WordSource): FieldHistory {
  const field = state.rows.flat().find((item) => item.id === id);
  if (!field) return state;

  const changed = { ...field, ...changes };
  const rows = state.rows.map((row) => (row.includes(field) ? row.map((item) => (item === field ? changed : item)) : row));
  const next = { ...state, rows, hasTyped: true, gesture: null };

  // As everywhere, Ctrl+Y ends with the first new word. Otherwise it could take that word away.
  if (source === "typed") return { ...next, future: [], undone: {} };
  if (source === "redo" || state.undone[id]) return next;
  return { ...next, undone: { ...state.undone, [id]: field } };
}

export function changeFields(state: FieldHistory, action: FieldAction): FieldHistory {
  const { rows, past, future, hasTyped, undone, versions } = state;

  switch (action.type) {
    case "typed":
      return hasTyped ? state : { ...state, hasTyped: true, gesture: null };

    case "change":
      return changeWords(state, action.id, action.changes, action.source ?? "typed");

    case "undo":
    case "redo": {
      const isUndo = action.type === "undo";
      const [from, to] = isUndo ? [past, future] : [future, past];
      const step = from.at(-1);
      if (!step || (isUndo && isUndoBlocked(state))) return state;

      const rest = from.slice(0, -1);
      const allWords = restoreRows(rows, [Object.values(undone)]);
      const saved = [...to, { rows: allWords, hasTyped, added: step.added }];
      const returned = Object.keys(isUndo ? {} : undone).map((id) => [id, (versions[id] ?? 0) + 1]);
      return {
        rows: restoreRows(step.rows, isUndo ? rows : allWords),
        past: isUndo ? rest : saved,
        future: isUndo ? saved : rest,
        hasTyped: step.hasTyped,
        gesture: null,
        undone: isUndo ? undone : {},
        versions: { ...versions, ...Object.fromEntries(returned) },
      };
    }

    default: {
      const arranged = arrangeFields(rows, action);
      if (arranged === rows) return state;

      const gesture = (action.type === "resize" || action.type === "style") && action.gesture ? action.gesture : null;
      if (gesture && gesture === state.gesture) return { ...state, rows: arranged };
      const knownIds = new Set(rows.flat().map(({ id }) => id));
      const added = arranged.flat().filter(({ id }) => !knownIds.has(id));
      return {
        rows: arranged,
        past: [...past, { rows, hasTyped, added }].slice(-STEPS_MAX),
        future: [],
        hasTyped: false,
        gesture,
        undone: {},
        versions,
      };
    }
  }
}
