import { isBlank } from "../../../shared/utils/cleanText.ts";
import { toComparable } from "../../../shared/utils/fingerprint.ts";
import type { StepType } from "../../../shared/utils/valueHistory.ts";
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
import { isObject, readText } from "./readJson.ts";
import type { JsonObject } from "./readJson.ts";
import type { LoreValues } from "./loreValidation.ts";
import { isHiddenField } from "./storedFields.ts";
import type { StoredField, StoredRow } from "./storedFields.ts";

const STEPS_MAX = 100;

// The keys that say where a field stands and how it looks. All others are its words.
const LOOK_KEYS = ["tone", "mark", "textAlign", "spacing"] as const;
const LAYOUT_KEYS: string[] = ["cell", "width", "side", "place", "hidden", ...LOOK_KEYS];

// What somebody types. All other keys are chosen.
const WORD_KEYS = ["content", "label", "value", "credit", "caption"];

// The entry at one moment. Who can read it, its project and its folder aren't part of it, so Ctrl+Z
// never changes those.
export interface EntryStep {
  rows: StoredRow[];
  values: LoreValues;
}

export interface FieldHistory extends EntryStep {
  // What Cancel goes back to: the fields from before anything was changed, but with everything hidden
  // that has been hidden since
  beginning: StoredRow[];
  // The entry as it was before each step, and after each step that was taken back
  past: EntryStep[];
  future: EntryStep[];
  // The place somebody is typing in. Until they pause or go on somewhere else, it's one step.
  typedIn: string | null;
  // Dragging a corner changes a picture many times, but it's one step
  gesture: string | null;
  // The field that a copy, a half or one with another value was made from. All of them can hold the
  // same words, so whoever hides one hides the others in the steps before and after.
  origins: Record<string, string>;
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
  // Words, a picture's address, a link. `typedIn`: the line or text somebody types in. Without it,
  // it's a step of its own. `isComposing`: a keyboard is still putting a word together, and changes
  // several letters at once.
  | { type: "change"; id: string; changes: JsonObject; typedIn?: string; isComposing?: boolean }
  // The same outside of the fields, like the title or the cover
  | { type: "write"; changes: Partial<LoreValues>; typedIn?: string; isComposing?: boolean }
  | { type: "pause" }
  // Changed outside of this page, so there's nothing to take back here
  | { type: "follow"; follow: (values: LoreValues) => LoreValues }
  // An entry keeps its last title
  | { type: "restoreTitle"; title: string }
  | Audience
  | { type: StepType }
  // The entry stays as it is, without a way back
  | { type: "forgetSteps" }
  | { type: "restart"; values: LoreValues };

export function startHistory(rows: StoredRow[], values: LoreValues, beginning = rows): FieldHistory {
  return { rows, values, beginning, past: [], future: [], typedIn: null, gesture: null, origins: {} };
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

// The words of `source`, in the place and with the look that `field` has
function withWordsOf(field: StoredField, source: StoredField): StoredField {
  const words = Object.entries(source).filter(([key]) => !LAYOUT_KEYS.includes(key));
  const layout = Object.entries(field).filter(([key]) => LAYOUT_KEYS.includes(key));
  return { ...Object.fromEntries([...words, ...layout]), id: field.id, type: field.type };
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
  const { rows, values, past, future, origins } = state;
  const hidden = new Set(fields.map((field) => getOrigin(origins, field)));
  // A copy that others still read can have had the same words
  const copies = rows.flat().filter((field) => !isHiddenField(field) && hidden.has(getOrigin(origins, field)));
  const hideInStep = (step: EntryStep) =>
    copies.reduce((words, copy) => forgetWords(words, copy, values), { ...step, rows: hideOrigins(step.rows, hidden, origins) });

  return {
    ...state,
    beginning: hideOrigins(state.beginning, hidden, origins, shown),
    past: past.map(hideInStep),
    future: future.map(hideInStep),
    typedIn: null,
    gesture: null,
  };
}

// Words that were taken out while nobody else could read them don't come back into the open
function forgetWords({ rows, values }: EntryStep, shown: StoredField, { tagsText }: LoreValues): EntryStep {
  return {
    rows: rows.map((row) => row.map((field) => (field.id === shown.id ? withWordsOf(field, shown) : field))),
    values: shown.type === "tags" ? { ...values, tagsText } : values,
  };
}

// Of stored JSON, whose keys can have come back from the database in another order
function isSame(one: unknown, other: unknown) {
  return one === other || JSON.stringify(toComparable(one)) === JSON.stringify(toComparable(other));
}

function looksTheSame(one: EntryStep, other: EntryStep) {
  const names = Object.keys(one.values) as (keyof LoreValues)[];
  return (
    names.every((name) => one.values[name] === other.values[name]) &&
    one.rows.length === other.rows.length &&
    one.rows.every(
      (row, index) =>
        row.length === other.rows[index].length && row.every((field, place) => isSame(field, other.rows[index][place])),
    )
  );
}

function withStep(state: FieldHistory): FieldHistory {
  const { rows, values, past } = state;
  return { ...state, past: [...past, { rows, values }].slice(-STEPS_MAX), future: [], typedIn: null, gesture: null };
}

// In a line, or in all paragraphs of a text
function countLetters(words: unknown): number {
  if (Array.isArray(words)) return words.reduce<number>((sum, part) => sum + countLetters(part), 0);
  return isObject(words) ? countLetters(words.text ?? words.content) : readText(words).length;
}

// Several letters that go at once, like a selected sentence. They're a step of their own, or a sentence
// that was typed and deleted quickly would be gone for good. Two can be a single emoji.
function isCut(words: JsonObject, changes: JsonObject) {
  const before = Object.keys(changes).map((key) => words[key]);
  return countLetters(before) - countLetters(Object.values(changes)) > 2;
}

function withWordStep(state: FieldHistory, typedIn: string | undefined, isNewStep: boolean): FieldHistory {
  const goesOn = typedIn && typedIn === state.typedIn && !isNewStep;
  return goesOn ? state : { ...withStep(state), typedIn: typedIn ?? null };
}

// In the entry and in all of its steps
function changeEverywhere(state: FieldHistory, change: (words: EntryStep) => EntryStep): FieldHistory {
  const { rows, values, past, future } = state;
  return { ...state, ...change({ rows, values }), past: past.map(change), future: future.map(change) };
}

// The last one that looks different. Words can have been typed and deleted again, and then there's
// nothing to see of that step.
function findStep({ rows, values, past, future }: FieldHistory, type: StepType) {
  const steps = type === "undo" ? past : future;
  return steps.findLastIndex((step) => !looksTheSame({ ...step, rows: keepReaders(step.rows, rows) }, { rows, values }));
}

export function canStep(state: FieldHistory, type: StepType) {
  return findStep(state, type) >= 0;
}

function takeStep(state: FieldHistory, type: StepType): FieldHistory {
  const { rows, values, past, future } = state;
  const [from, to] = type === "undo" ? [past, future] : [future, past];
  const index = findStep(state, type);
  if (index < 0) return state;

  const rest = from.slice(0, index);
  const passed = [...to, { rows, values }];
  return {
    ...state,
    rows: keepReaders(from[index].rows, rows),
    values: from[index].values,
    past: type === "undo" ? rest : passed,
    future: type === "undo" ? passed : rest,
    typedIn: null,
    gesture: null,
  };
}

// What differs between two steps: something outside of the fields, or a field that's in both. `line`
// is missing when its words are the same, and only its picture or its look has changed.
export interface StepChange {
  id?: string;
  line?: string;
  before?: unknown;
  after?: unknown;
}

export function findChange(before: EntryStep, after: EntryStep): StepChange | null {
  const names = Object.keys(before.values) as (keyof LoreValues)[];
  const name = names.find((item) => before.values[item] !== after.values[item]);
  if (name) return { line: name, before: before.values[name], after: after.values[name] };

  const fields = new Map(before.rows.flat().map((field) => [field.id, field]));
  for (const field of after.rows.flat()) {
    const old = fields.get(field.id);
    if (old && !isSame(old, field)) {
      const line = WORD_KEYS.find((key) => !isSame(old[key], field[key]));
      return line ? { id: field.id, line, before: old[line], after: field[line] } : { id: field.id };
    }
  }
  return null;
}

export function changeFields(state: FieldHistory, action: FieldAction): FieldHistory {
  const { rows, values } = state;

  switch (action.type) {
    case "change": {
      const { id, changes, typedIn, isComposing } = action;
      const field = rows.flat().find((item) => item.id === id);
      const changed = field && { ...field, ...changes };
      // The same picture chosen once more takes no step away from Ctrl+Y
      if (!changed || (!typedIn && isSame(changed, field))) return state;

      return {
        ...withWordStep(state, typedIn && `${id} ${typedIn}`, !isComposing && isCut(field, changes)),
        rows: rows.map((row) => (row.includes(field) ? row.map((item) => (item === field ? changed : item)) : row)),
      };
    }

    case "write": {
      const { changes, typedIn, isComposing } = action;
      const changed = { ...values, ...changes };
      if (!typedIn && isSame(changed, values)) return state;
      return { ...withWordStep(state, typedIn, !isComposing && isCut({ ...values }, { ...changes })), values: changed };
    }

    case "pause":
      return state.typedIn ? { ...state, typedIn: null } : state;

    case "follow": {
      const names = Object.keys(values) as (keyof LoreValues)[];
      const followed = action.follow(values);
      const changed = names.filter((name) => followed[name] !== values[name]).map((name) => [name, followed[name]]);
      if (changed.length === 0) return state;

      const changes: Partial<LoreValues> = Object.fromEntries(changed);
      return changeEverywhere(state, (words) => ({ ...words, values: { ...words.values, ...changes } }));
    }

    case "restoreTitle": {
      const { title } = action;
      const restored = changeEverywhere(state, (words) =>
        isBlank(words.values.title) ? { ...words, values: { ...words.values, title } } : words,
      );
      return { ...restored, typedIn: null };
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

    case "show": {
      const { field } = action;
      const known = changeEverywhere(state, (words) => forgetWords(words, field, values));
      return { ...known, rows: replaceField(rows, field.id, field), typedIn: null, gesture: null };
    }

    case "undo":
    case "redo":
      return takeStep(state, action.type);

    case "forgetSteps":
      return { ...state, past: [], future: [], typedIn: null, gesture: null };

    case "restart":
      return { ...startHistory(state.beginning, action.values), origins: state.origins };

    default: {
      const arranged = arrangeFields(rows, action);
      if (looksTheSame({ rows: arranged, values }, state)) return state;

      const gesture = (action.type === "resize" || action.type === "style") && action.gesture ? action.gesture : null;
      if (gesture && gesture === state.gesture) return { ...state, rows: arranged };
      const knownIds = new Set(rows.flat().map(({ id }) => id));
      const added = arranged.flat().filter(({ id }) => !knownIds.has(id));
      return { ...withStep(state), rows: arranged, gesture, origins: getOrigins(state, action, added) };
    }
  }
}
