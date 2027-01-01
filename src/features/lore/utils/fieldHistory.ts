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
  withKeys,
} from "./arrangeFields.ts";
import type { Destination, FieldStep, InsertPoint, PictureSpot, RowAlign } from "./arrangeFields.ts";
import { isObject } from "./readJson.ts";
import type { JsonObject } from "./readJson.ts";
import { isEmptyContent, isHiddenField } from "./storedFields.ts";
import type { StoredField, StoredRow } from "./storedFields.ts";

const STEPS_MAX = 50;

// The keys that say where a field stands and how it looks. All others are its words.
const LOOK_KEYS = ["tone", "mark", "textAlign", "spacing"] as const;
const LAYOUT_KEYS: string[] = ["cell", "width", "side", "place", "hidden", ...LOOK_KEYS];
// What somebody types. All other keys are chosen.
const TYPED_KEYS = ["content", "label", "value", "credit", "caption"];

// Whether words were typed, or taken back or brought again by the text they stand in
export type WordSource = "typed" | "undo" | "redo";

interface HistoryStep {
  rows: StoredRow[];
  hasTyped: boolean;
  // The fields that came with the step, as they were then
  added: StoredField[];
  // The words of the entry's tags back then
  tagsText: string;
}

export interface FieldHistory {
  rows: StoredRow[];
  // What Cancel goes back to: the fields from before anything was changed, but with everything hidden
  // that has been hidden since
  beginning: StoredRow[];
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
  // Goes up when a field has to be drawn anew, because the editor of a text reads its words only once
  versions: Record<string, number>;
  // The field that a copy, a half or one with another value was made from. All of them can hold the
  // same words, so whoever hides one hides the others in the steps before and after.
  origins: Record<string, string>;
  // Tags are written outside of their field
  tagsText: string;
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

// Who reads a field. Like Private and Public it's not a step for Ctrl+Z, which could show readers a
// field its writer has hidden.
export type Audience =
  | { type: "hide"; id: string }
  // Hidden in another tab: these fields, and here whatever was made from them. `shown`: what others
  // can read there, for example the field a hidden copy was made from.
  | { type: "hideAll"; fields: StoredField[]; shown: StoredField[] }
  // Its links can have other names now
  | { type: "show"; field: StoredField };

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
  | Audience
  // Something was written outside of the fields, like the title or the tags
  | { type: "typed"; tagsText?: string }
  | { type: "undo" | "redo" }
  | { type: "restart" };

export function startHistory(rows: StoredRow[], beginning = rows): FieldHistory {
  return {
    rows,
    beginning,
    past: [],
    future: [],
    hasTyped: false,
    gesture: null,
    undone: {},
    versions: {},
    origins: {},
    tagsText: "",
  };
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

function isWithoutWords(value: unknown) {
  return typeof value === "string" ? isBlank(value) : isEmptyContent(value);
}

// Going back or forward never changes who reads a field that's still there
function keepReaders(rows: StoredRow[], current: StoredRow[]) {
  const currentFields = new Map(current.flat().map((field) => [field.id, field]));

  return rows.map((row) =>
    row.map((field) => {
      const isHidden = isHiddenField(currentFields.get(field.id) ?? field);
      return isHidden === isHiddenField(field) ? field : withKeys(field, { hidden: isHidden || undefined });
    }),
  );
}

// The field itself, then the one it was made from, and so on
export function getLineage(origins: Record<string, string>, id: string) {
  const lineage = [id];
  // What a browser has kept could go round in circles
  for (let from = origins[id]; from && !lineage.includes(from); from = origins[from]) {
    lineage.push(from);
  }
  return lineage;
}

// The first of them all. An entry has only one list of tags, whichever field shows it.
function getOrigin(origins: Record<string, string>, { id, type }: StoredField) {
  return type === "tags" ? "tags" : getLineage(origins, id).at(-1);
}

// What a step brought along was made from the field it's about, except a field that was just added
function getOrigins({ rows, origins }: FieldHistory, action: Arrangement, added: StoredField[]) {
  const isInsert = action.type === "insert";
  const sourceId = isInsert ? action.point.at === "cursor" && action.point.id : action.id;
  const source = rows.flat().find(({ id }) => id === sourceId);
  if (!source) return origins;

  const made = added.filter(({ id }) => !isInsert || id !== action.field.id);
  return { ...origins, ...Object.fromEntries(made.map(({ id }) => [id, source.type === "tags" ? "tags" : source.id])) };
}

// `shown`: these are read by others anyway, whatever was made from them
function hideOrigins(
  rows: StoredRow[],
  hidden: Set<string | undefined>,
  origins: Record<string, string>,
  shown: StoredField[] = [],
) {
  const shownIds = new Set(shown.map(({ id }) => id));
  return rows.map((row) =>
    row.map((field) =>
      hidden.has(getOrigin(origins, field)) && !isHiddenField(field) && !shownIds.has(field.id)
        ? withKeys(field, { hidden: true })
        : field,
    ),
  );
}

// An older version of these rows, without anything that's hidden by now or was made from it
export function hideLikeIn(rows: StoredRow[], older: StoredRow[], origins: Record<string, string>) {
  const fields = rows.flat();
  const hidden = new Set(fields.filter(isHiddenField).map((field) => getOrigin(origins, field)));
  return hideOrigins(older, hidden, origins, fields.filter((field) => !isHiddenField(field)));
}

// In the steps that can bring the words back, and in the beginning
function hideWords(state: FieldHistory, fields: StoredField[], shown: StoredField[]): FieldHistory {
  const { past, future, origins } = state;
  const hidden = new Set(fields.map((field) => getOrigin(origins, field)));
  const hideInStep = (step: HistoryStep) => ({ ...step, rows: hideOrigins(step.rows, hidden, origins) });

  return {
    ...state,
    beginning: hideOrigins(state.beginning, hidden, origins, shown),
    past: past.map(hideInStep),
    future: future.map(hideInStep),
    gesture: null,
  };
}

function hasNewWords(field: StoredField, first: StoredField) {
  return TYPED_KEYS.some((key) => !isWithoutWords(field[key]) && JSON.stringify(field[key]) !== JSON.stringify(first[key]));
}

// Whether going back would take away a field that was written in since it came
export function isUndoBlocked({ rows, past, tagsText }: FieldHistory) {
  const fields = rows.flat();
  const step = past.at(-1);
  return (step?.added ?? []).some((first) => {
    const field = fields.find(({ id }) => id === first.id);
    if (field?.type === "tags") return !isBlank(tagsText) && tagsText !== step?.tagsText;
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
    case "typed": {
      const { tagsText = state.tagsText } = action;
      return hasTyped && tagsText === state.tagsText ? state : { ...state, tagsText, hasTyped: true, gesture: null };
    }

    case "hide": {
      const field = rows.flat().find(({ id }) => id === action.id);
      if (!field) return state;

      const hiddenRows = styleField(rows, field.id, { hidden: true });
      const shown = hiddenRows.flat().filter((item) => !isHiddenField(item));
      return hideWords({ ...state, rows: hiddenRows }, [field], shown);
    }

    case "hideAll": {
      const { fields, shown } = action;
      const hidden = new Set(fields.map((field) => getOrigin(state.origins, field)));
      return hideWords({ ...state, rows: hideOrigins(rows, hidden, state.origins, shown) }, fields, shown);
    }

    // Its text begins anew, with a new object. Otherwise its own Ctrl+Z could bring back words that
    // were taken out while nobody else could read them.
    case "show": {
      const { id, content } = action.field;
      const field = isObject(content) ? { ...action.field, content: { ...content } } : action.field;
      return {
        ...state,
        rows: replaceField(rows, id, field),
        gesture: null,
        undone: {},
        versions: { ...versions, [id]: (versions[id] ?? 0) + 1 },
      };
    }

    case "change":
      return changeWords(state, action.id, action.changes, action.source ?? "typed");

    // Every text begins anew
    case "restart": {
      const ids = state.beginning.flat().map(({ id }) => id);
      return {
        ...startHistory(state.beginning),
        origins: state.origins,
        versions: { ...versions, ...Object.fromEntries(ids.map((id) => [id, (versions[id] ?? 0) + 1])) },
      };
    }

    case "undo":
    case "redo": {
      const isUndo = action.type === "undo";
      const [from, to] = isUndo ? [past, future] : [future, past];
      const step = from.at(-1);
      if (!step || (isUndo && isUndoBlocked(state))) return state;

      const rest = from.slice(0, -1);
      const allWords = restoreRows(rows, [Object.values(undone)]);
      const saved = [...to, { ...step, rows: allWords, hasTyped }];
      const returned = Object.keys(isUndo ? {} : undone).map((id) => [id, (versions[id] ?? 0) + 1]);
      return {
        ...state,
        rows: keepReaders(restoreRows(step.rows, isUndo ? rows : allWords), rows),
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
        ...state,
        rows: arranged,
        past: [...past, { rows, hasTyped, added, tagsText: state.tagsText }].slice(-STEPS_MAX),
        future: [],
        hasTyped: false,
        gesture,
        undone: {},
        origins: getOrigins(state, action, added),
      };
    }
  }
}
