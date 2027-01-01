import { useEffect, useReducer, useRef, useState } from "react";
import type { ChangeEvent, RefObject } from "react";
import { flushSync } from "react-dom";
import { getChangeEnd } from "../utils/getChangeEnd.ts";
import { canStep, changeValues, getChangedNames, startValues } from "../utils/valueHistory.ts";
import type { FormValues, StepType } from "../utils/valueHistory.ts";
import { useStepKeys } from "./useStepKeys.ts";

// In milliseconds. Words after a longer pause are a step of their own.
const PAUSE = 500;

interface ValueHistoryOptions<Values> {
  start: Values;
  formRef: RefObject<HTMLFormElement | null>;
  // While it's saving
  isLocked: boolean;
}

// The values of a form, and the way back with the arrows or Ctrl+Z
export function useValueHistory<Values extends FormValues<Values>>(options: ValueHistoryOptions<Values>) {
  const { start, formRef, isLocked } = options;
  const [history, dispatch] = useReducer(changeValues<Values>, start, startValues);
  const { values, typedIn } = history;
  const isComposingRef = useRef(false);
  // For screen readers. The count: the same words are said again for the next step.
  const [announcement, setAnnouncement] = useState({ text: "", count: 0 });

  // The writer sees what has changed, and whoever writes goes on right there
  function takeStep(type: StepType) {
    const next = changeValues(history, { type }).values;
    const [name] = getChangedNames(values, next);
    if (!name) {
      return;
    }

    const isWriting = document.activeElement instanceof HTMLTextAreaElement;
    flushSync(() => dispatch({ type }));
    setAnnouncement(({ count }) => ({ text: type === "undo" ? "Undone." : "Done again.", count: count + 1 }));

    const line = String(name);
    const changed = formRef.current?.querySelector(`[data-line~="${line}"], [name="${line}"]`);
    if (isWriting && changed instanceof HTMLTextAreaElement) {
      const end = getChangeEnd(values[name], next[name]);
      changed.focus({ preventScroll: true });
      changed.setSelectionRange(end, end);
    }
    changed?.scrollIntoView({ block: "nearest" });
  }

  const pressStep = useStepKeys({ formRef, isLocked, isComposingRef, onStep: takeStep });

  useEffect(() => {
    if (!typedIn) {
      return;
    }

    const timer = setTimeout(() => dispatch({ type: "pause" }), PAUSE);
    return () => clearTimeout(timer);
  }, [typedIn, values]);

  // `name`: the text somebody types in
  function write(changes: Partial<Values>, name?: keyof Values) {
    dispatch({ type: "write", changes, typedIn: name, isComposing: isComposingRef.current });
  }

  // Letters belong to one step, and every choice is one of its own
  function handleChange({ target }: ChangeEvent<HTMLTextAreaElement | HTMLSelectElement>) {
    const name = target.name as keyof Values;
    const changes = { [name]: target.value } as Partial<Values>;
    write(changes, target instanceof HTMLTextAreaElement ? name : undefined);
  }

  return {
    values,
    announcement,
    steps: {
      canUndo: !isLocked && canStep(history, "undo"),
      canRedo: !isLocked && canStep(history, "redo"),
      onPress: pressStep,
    },
    write,
    handleChange,
    restore: (name: keyof Values, value: string) => dispatch({ type: "restore", name, value }),
    follow: (follow: (step: Values, current: Values) => Values) => dispatch({ type: "follow", follow }),
    restart: (beginning?: Values) => dispatch({ type: "restart", values: beginning }),
  };
}
