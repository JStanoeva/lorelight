import { isBlank } from "./cleanText.ts";

export type StepType = "undo" | "redo";
export type FormValues<Values> = Record<keyof Values, string>;

const STEPS_MAX = 100;

// What a page holds at one moment, and every step that led there
export interface ValueHistory<Values> {
  values: Values;
  // As it was before each step, and after each step that was taken back
  past: Values[];
  future: Values[];
  // The text somebody is typing in. Until they pause or go on somewhere else, it's one step.
  typedIn: keyof Values | null;
}

export type ValueAction<Values> =
  // `typedIn`: the text somebody types in. Without it, it's a step of its own. `isComposing`: a
  // keyboard is still putting a word together, and changes several letters at once.
  | { type: "write"; changes: Partial<Values>; typedIn?: keyof Values; isComposing?: boolean }
  | { type: "pause" }
  // Changed outside of this page, so there's nothing to take back here. Asked for every step, next to
  // what the page holds now.
  | { type: "follow"; follow: (step: Values, values: Values) => Values }
  // For a text that can't stay empty
  | { type: "restore"; name: keyof Values; value: string }
  | { type: StepType }
  // Without values only the steps go
  | { type: "restart"; values?: Values };

export function startValues<Values>(values: Values): ValueHistory<Values> {
  return { values, past: [], future: [], typedIn: null };
}

export function getChangedNames<Values extends FormValues<Values>>(before: Values, after: Values) {
  return (Object.keys(after) as (keyof Values)[]).filter((name) => before[name] !== after[name]);
}

// The last one that looks different. Words can have been typed and deleted again, and then there's
// nothing to see of that step.
function findStep<Values extends FormValues<Values>>({ values, past, future }: ValueHistory<Values>, type: StepType) {
  const steps = type === "undo" ? past : future;
  return steps.findLastIndex((step) => getChangedNames(step, values).length > 0);
}

export function canStep<Values extends FormValues<Values>>(history: ValueHistory<Values>, type: StepType) {
  return findStep(history, type) >= 0;
}

function takeStep<Values extends FormValues<Values>>(
  history: ValueHistory<Values>,
  type: StepType,
): ValueHistory<Values> {
  const { values, past, future } = history;
  const [from, to] = type === "undo" ? [past, future] : [future, past];
  const index = findStep(history, type);
  if (index < 0) return history;

  const rest = from.slice(0, index);
  const passed = [...to, values];
  return {
    values: from[index],
    past: type === "undo" ? rest : passed,
    future: type === "undo" ? passed : rest,
    typedIn: null,
  };
}

// On the page and in all of its steps
function changeEverywhere<Values>(history: ValueHistory<Values>, change: (values: Values) => Values) {
  const { values, past, future } = history;
  return { ...history, values: change(values), past: past.map(change), future: future.map(change) };
}

export function changeValues<Values extends FormValues<Values>>(
  history: ValueHistory<Values>,
  action: ValueAction<Values>,
): ValueHistory<Values> {
  const { values, past, typedIn } = history;

  switch (action.type) {
    case "write": {
      const written = { ...values, ...action.changes };
      // The same genre chosen once more takes no step away from Ctrl+Y
      if (getChangedNames(values, written).length === 0) return history;

      const name = action.typedIn;
      // Several letters that go at once are a step of their own, or a sentence that was typed and
      // deleted quickly would be gone for good. Two can be a single emoji.
      const isCut = name && !action.isComposing && values[name].length - written[name].length > 2;
      if (name && name === typedIn && !isCut) return { ...history, values: written };
      return { values: written, past: [...past, values].slice(-STEPS_MAX), future: [], typedIn: name ?? null };
    }

    case "pause":
      return typedIn ? { ...history, typedIn: null } : history;

    case "follow":
      return changeEverywhere(history, (step) => action.follow(step, values));

    case "restore": {
      const { name, value } = action;
      const restored = changeEverywhere(history, (step) => (isBlank(step[name]) ? { ...step, [name]: value } : step));
      return { ...restored, typedIn: null };
    }

    case "undo":
    case "redo":
      return takeStep(history, action.type);

    case "restart":
      return startValues(action.values ?? values);
  }
}
