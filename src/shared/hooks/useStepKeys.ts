import { useEffect, useEffectEvent, useState } from "react";
import type { RefObject } from "react";
import { isShortcut } from "../utils/isShortcut.ts";
import type { StepType } from "../utils/valueHistory.ts";

// As the browser calls them, for example in its own menu
const BROWSER_STEPS: Record<string, StepType> = { historyUndo: "undo", historyRedo: "redo" };

interface StepKeysOptions {
  formRef: RefObject<HTMLFormElement | null>;
  // While it's saving
  isLocked: boolean;
  // Whether a keyboard is still putting a word together
  isComposingRef: RefObject<boolean>;
  onStep: (type: StepType) => void;
}

// Ctrl+Z, Ctrl+Y and the browser's own Undo lead to the steps of the page, except in an input with
// data-own-undo. Returns what an arrow does.
export function useStepKeys({ formRef, isLocked, isComposingRef, onStep }: StepKeysOptions) {
  // A step that waits until the keyboard of a phone has finished its word
  const [waitingStep, setWaitingStep] = useState<StepType | null>(null);

  // With an arrow. The focus leaves the text for a moment, and with that the word is finished.
  function pressStep(type: StepType) {
    if (isLocked) {
      return;
    }

    const active = document.activeElement;
    if (isComposingRef.current && active instanceof HTMLElement) {
      active.blur();
      active.focus({ preventScroll: true });
      setWaitingStep(type);
    } else {
      onStep(type);
    }
  }

  const stepAfterWaiting = useEffectEvent((type: StepType) => {
    setWaitingStep(null);
    onStep(type);
  });
  useEffect(() => {
    if (!waitingStep) {
      return;
    }

    const timer = setTimeout(() => stepAfterWaiting(waitingStep), 60);
    return () => clearTimeout(timer);
  }, [waitingStep]);

  const handleStep = useEffectEvent((event: Event, type: StepType | undefined) => {
    const target = event.target as Element;
    const isHere = target === document.body || formRef.current?.contains(target);
    if (!type || !isHere || target.closest("[data-own-undo]")) {
      return;
    }

    event.preventDefault();
    // Not behind an open dialog
    if (!document.querySelector("dialog[open]")) pressStep(type);
  });
  useEffect(() => {
    // On its way down, before a text can use the key itself
    const options = { capture: true };
    const handleKeyDown = (event: KeyboardEvent) => {
      const isRedo = isShortcut(event, "y") || isShortcut(event, "z", true);
      if (!event.isComposing) handleStep(event, isRedo ? "redo" : isShortcut(event, "z") ? "undo" : undefined);
    };
    const handleInput = (event: InputEvent) => handleStep(event, BROWSER_STEPS[event.inputType]);
    const handleComposition = (event: CompositionEvent) => {
      isComposingRef.current = event.type !== "compositionend";
    };
    document.addEventListener("keydown", handleKeyDown, options);
    document.addEventListener("beforeinput", handleInput, options);
    document.addEventListener("compositionstart", handleComposition, options);
    document.addEventListener("compositionend", handleComposition, options);

    return () => {
      document.removeEventListener("keydown", handleKeyDown, options);
      document.removeEventListener("beforeinput", handleInput, options);
      document.removeEventListener("compositionstart", handleComposition, options);
      document.removeEventListener("compositionend", handleComposition, options);
    };
  }, [isComposingRef]);

  return pressStep;
}
