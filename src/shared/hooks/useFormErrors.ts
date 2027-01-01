import { useState } from "react";
import { flushSync } from "react-dom";
import type { FocusEvent } from "react";

// One optional message per field, so a misspelled field name is a type error.
export type FormErrors<Values> = Partial<Record<keyof Values, string>>;

// The messages of a form, and when they're shown. `validate(values)` returns an errors object. It runs
// on every render, so the errors always match the current values and are never stored in state.
export function useFormErrors<Values extends object>(values: Values, validate: (values: Values) => FormErrors<Values>) {
  const [touched, setTouched] = useState<Partial<Record<keyof Values, boolean>>>({});
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const errors = validate(values);

  // Shown only after the field was left once or a submit was tried, so typing doesn't paint it red
  function getShownError(name: keyof Values) {
    return touched[name] || hasSubmitted ? errors[name] : undefined;
  }

  function handleBlur(event: FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const { name } = event.target;
    setTouched((current) => ({ ...current, [name]: true }));
  }

  function validateBeforeSubmit(form: HTMLFormElement) {
    const firstInvalidField = Object.keys(values).find((name) => errors[name as keyof Values]);

    if (!firstInvalidField) {
      setHasSubmitted(true);
      return true;
    }

    // flushSync renders the error messages right away, so the field already has its error
    // when it gets focus, and a screen reader reads both together
    flushSync(() => setHasSubmitted(true));
    const field = form.elements.namedItem(firstInvalidField);
    // A radio group comes back as a RadioNodeList, which has no focus(): focus its first radio
    const target = field instanceof RadioNodeList ? field[0] : field;
    if (target instanceof HTMLElement) {
      // The submit button leaves focus in the last field, where focus() would do nothing (not even
      // scroll), so blur it first; a screen reader then reads it again with its error.
      if (target === document.activeElement) {
        target.blur();
      }
      target.focus();
    }
    return false;
  }

  return { getShownError, handleBlur, validateBeforeSubmit };
}
