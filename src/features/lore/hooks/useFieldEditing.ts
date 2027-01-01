import { useCallback, useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import type { RefObject } from "react";
import { flushSync } from "react-dom";
import { isBlank } from "../../../shared/utils/cleanText.ts";
import { isShortcut } from "../../../shared/utils/isShortcut.ts";
import { WITH_RICH_TEXT } from "../constants/fieldKinds.ts";
import { arrangeFields, canStep, changeFields, findChange } from "../utils/fieldHistory.ts";
import type { Audience, FieldHistory, FieldMove, FieldResize, FieldStyle, StepChange, StepType } from "../utils/fieldHistory.ts";
import { describePlace, getFieldName } from "../utils/fieldName.ts";
import { getChangeEnd } from "../utils/getChangeEnd.ts";
import type { LoreValues } from "../utils/loreValidation.ts";
import { readText } from "../utils/readJson.ts";
import type { JsonObject } from "../utils/readJson.ts";
import type { InsertPoint } from "../utils/arrangeFields.ts";
import type { StoredField } from "../utils/storedFields.ts";
import type { TextEditors } from "../utils/textEditors.ts";

// In milliseconds. Words after a longer pause are a step of their own.
const PAUSE = 500;
// As the browser calls them, for example in its own menu
const BROWSER_STEPS: Record<string, StepType> = { historyUndo: "undo", historyRedo: "redo" };

interface FieldEditing {
  // The entry it begins with
  start: FieldHistory;
  // One of them, to write in at once
  firstFieldId?: string;
  // While it's saving
  isLocked: boolean;
  textEditors: TextEditors;
  formRef: RefObject<HTMLFormElement | null>;
  addButtonRef: RefObject<HTMLButtonElement | null>;
}

// An entry while it's written: its words, its fields and where they stand, and the way back with Ctrl+Z
export function useFieldEditing(options: FieldEditing) {
  const { start, firstFieldId, isLocked, textEditors, formRef, addButtonRef } = options;
  const [history, dispatch] = useReducer(changeFields, start);
  const { rows, values, beginning, origins, typedIn } = history;
  // The field that takes the focus as soon as it's there
  const [newFieldId, setNewFieldId] = useState(firstFieldId);
  // A step that waits until the keyboard of a phone has finished its word
  const [waitingStep, setWaitingStep] = useState<StepType | null>(null);
  const isComposingRef = useRef(false);
  // For screen readers. The count: the same words are said again for another field.
  const [announcement, setAnnouncement] = useState({ text: "", count: 0 });

  const announce = useCallback((text: string) => {
    setAnnouncement(({ count }) => ({ text, count: count + 1 }));
  }, []);

  const getEditors = useCallback(
    () => [...(formRef.current?.querySelectorAll<HTMLElement>(".field-editor") ?? [])],
    [formRef],
  );

  // A field that changes its row is drawn anew, so its dots have to be looked up again.
  // `selector`: what gets the focus when it isn't the dots.
  const focusGrip = useCallback(
    (id: string | undefined, selector = ".field-grip") => {
      const editor = getEditors().find((item) => item.dataset.id === id);
      editor?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
      editor?.scrollIntoView({ block: "nearest" });
      return Boolean(editor);
    },
    [getEditors],
  );

  // useCallback: a field is only drawn again when it has changed itself
  const change = useCallback(
    (id: string, changes: JsonObject, typedIn?: string) =>
      dispatch({ type: "change", id, changes, typedIn, isComposing: isComposingRef.current }),
    [],
  );
  function write(changes: Partial<LoreValues>, typedIn?: string) {
    dispatch({ type: "write", changes, typedIn, isComposing: isComposingRef.current });
  }
  function restoreTitle(title: string) {
    dispatch({ type: "restoreTitle", title });
  }
  function follow(change: (values: LoreValues) => LoreValues) {
    dispatch({ type: "follow", follow: change });
  }
  // The focus stays where it is: on a slider, a colour or a corner of a picture
  const adjust = useCallback((action: FieldResize | FieldStyle) => dispatch(action), []);

  // `nextId`: the field to write in afterwards, when it's another one
  const add = useCallback(
    (field: StoredField, point: InsertPoint, nextId = field.id) => {
      flushSync(() => {
        setNewFieldId(nextId);
        dispatch({ type: "insert", field, point });
      });
      announce(`Added ${getFieldName(field)}.`);
    },
    [announce],
  );

  const replace = useCallback(
    (id: string, field: StoredField, label: string) => {
      flushSync(() => {
        setNewFieldId(undefined);
        dispatch({ type: "replace", id, field });
      });
      focusGrip(field.id, field.type === "date" ? ".field-date" : undefined);
      announce(`${label}: ${getFieldName(field)}.`);
    },
    [focusGrip, announce],
  );

  function setAudience(action: Audience, field: StoredField) {
    flushSync(() => {
      setNewFieldId(undefined);
      dispatch(action);
    });
    focusGrip(field.id);
    announce(`Only me is ${action.type === "hide" ? "on" : "off"}: ${getFieldName(field)}.`);
  }

  // `shownFields`: what others can read in the version where these were hidden
  function hideAll(hiddenFields: StoredField[], shownFields: StoredField[]) {
    dispatch({ type: "hideAll", fields: hiddenFields, shown: shownFields });
  }

  // Back to the beginning, for Cancel
  function restart(startValues: LoreValues) {
    setNewFieldId(undefined);
    dispatch({ type: "restart", values: startValues });
  }

  function getArrangedId(action: FieldMove) {
    if (action.type === "duplicate") return action.copyId;
    return action.type === "replace" ? action.field.id : action.id;
  }

  // Duplicate, move, align: the field keeps the focus on its dots, wherever it went. `label`: of the
  // choice in the menu.
  function arrange(action: FieldMove, label = "") {
    const arranged = arrangeFields(rows, action);
    const id = getArrangedId(action);
    const field = arranged.flat().find((item) => item.id === id);
    if (arranged === rows || !field) {
      return;
    }

    flushSync(() => {
      setNewFieldId(undefined);
      dispatch(action);
    });
    focusGrip(id);
    const name = getFieldName(field);
    if (["align", "picture", "replace"].includes(action.type)) {
      announce(`${label}: ${name}.`);
    } else {
      announce(`${action.type === "duplicate" ? "Copied" : "Moved"} ${name}. Now in ${describePlace(arranged, id)}.`);
    }
  }

  // The field that takes its place gets the focus, so the page stays where it is
  const remove = useCallback(
    (id: string, name: string, button: Element) => {
      const index = getEditors().findIndex((editor) => editor.contains(button));
      flushSync(() => {
        setNewFieldId(undefined);
        dispatch({ type: "remove", id });
      });

      const editors = getEditors();
      const next = editors[index] ?? editors.at(-1) ?? addButtonRef.current;
      next?.focus({ preventScroll: true });
      announce(`Removed ${name}. You can undo this.`);
    },
    [getEditors, announce, addButtonRef],
  );

  // The writer sees what has changed, and whoever writes goes on right there
  function showChange({ id, line, before, after }: StepChange, isWriting: boolean) {
    if (id && line === "content") {
      textEditors.show(id, isWriting);
      return null;
    }

    const place = id ? getEditors().find((editor) => editor.dataset.id === id) : formRef.current;
    const changed = place?.querySelector<HTMLElement>(`[data-line~="${line}"], [name="${line}"]`);
    // An empty title gets its words back as soon as somebody leaves it
    const isEmptyTitle = line === "title" && isBlank(readText(after));
    if ((isWriting || isEmptyTitle) && changed instanceof HTMLTextAreaElement) {
      const end = getChangeEnd(readText(before), readText(after));
      changed.focus({ preventScroll: true });
      changed.setSelectionRange(end, end);
    }
    (changed ?? (id ? place : null))?.scrollIntoView({ block: "nearest" });
    return changed;
  }

  // Where somebody is, before a step changes the page
  function getPosition() {
    const active = document.activeElement;
    // A menu belongs to the field whose dots have opened it
    const openGrip = active?.closest(".field-menu") && formRef.current?.querySelector(".field-grip[aria-expanded='true']");
    const editor = (openGrip || active)?.closest<HTMLElement>(".field-editor");
    // The toolbar belongs to the selected words, and can be gone with them
    const isInText = Boolean(active?.closest("[contenteditable='true'], .format-toolbar"));

    return {
      id: editor?.dataset.id,
      index: editor ? getEditors().indexOf(editor) : -1,
      isNowhere: active === document.body,
      isOnArrow: Boolean(active?.closest(".lore-bar .step-buttons")),
      isInText,
      isWriting: isInText || Boolean(active?.matches("textarea")),
    };
  }

  // What had the focus is gone after a step, or was drawn anew in another row. The same field gets it,
  // or the one in its place.
  function focusNearby(id: string | undefined, index: number) {
    const editors = getEditors();
    const neighbour = editors.find((editor) => editor.dataset.id === id) ?? editors[index] ?? editors.at(-1);
    return focusGrip(neighbour?.dataset.id);
  }

  function takeStep(type: StepType) {
    const next = changeFields(history, { type });
    const change = findChange(history, next);
    const position = getPosition();
    const knownIds = new Set(rows.flat().map((field) => field.id));
    const newFields = next.rows.flat().filter(({ id }) => !knownIds.has(id));

    // Whoever writes goes on writing: in the text that's back, or in the same one in another row
    const newText = newFields.findLast((field) => [...WITH_RICH_TEXT, "table"].includes(field.type));
    const sameId = newFields.length === 0 ? position.id : undefined;
    flushSync(() => {
      setNewFieldId(position.isInText ? (newText?.id ?? sameId) : undefined);
      dispatch({ type });
    });
    if (next.rows !== rows || next.values !== values) announce(type === "undo" ? "Undone." : "Done again.");

    const returned = newText ?? newFields.at(0);
    if (returned && !position.isOnArrow && !(position.isInText && newText)) focusGrip(returned.id);
    else if (returned) getEditors().find((editor) => editor.dataset.id === returned.id)?.scrollIntoView({ block: "nearest" });
    const changed = !returned && change ? showChange(change, position.isWriting) : null;

    const isLost = document.activeElement === document.body && !position.isNowhere;
    if (isLost && !(position.id && focusNearby(position.id, position.index))) {
      // The button of a cover has another one in its place
      (changed ?? addButtonRef.current)?.focus({ preventScroll: true });
    }
  }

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
      takeStep(type);
    }
  }

  const stepAfterWaiting = useEffectEvent((type: StepType) => {
    setWaitingStep(null);
    takeStep(type);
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
    // The year in a calendar isn't a part of the entry
    if (!type || !isHere || target.closest(".calendar-year")) {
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
  }, []);

  useEffect(() => {
    if (!typedIn) {
      return;
    }

    const timer = setTimeout(() => dispatch({ type: "pause" }), PAUSE);
    return () => clearTimeout(timer);
  }, [typedIn, rows, values]);

  const steps = {
    canUndo: !isLocked && canStep(history, "undo"),
    canRedo: !isLocked && canStep(history, "redo"),
    onPress: pressStep,
  };
  return {
    rows,
    values,
    beginning,
    origins,
    newFieldId,
    announcement,
    steps,
    change,
    adjust,
    add,
    replace,
    setAudience,
    hideAll,
    restart,
    arrange,
    remove,
    write,
    restoreTitle,
    follow,
  };
}
