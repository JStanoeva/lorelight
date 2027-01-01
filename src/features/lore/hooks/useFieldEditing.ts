import { useCallback, useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import type { RefObject } from "react";
import { flushSync } from "react-dom";
import { isShortcut } from "../../../shared/utils/isShortcut.ts";
import { WITH_RICH_TEXT } from "../constants/fieldKinds.ts";
import { arrangeFields, changeFields, isUndoBlocked } from "../utils/fieldHistory.ts";
import type { Audience, FieldHistory, FieldMove, FieldResize, FieldStyle, WordSource } from "../utils/fieldHistory.ts";
import { describePlace, getFieldName } from "../utils/fieldName.ts";
import type { JsonObject } from "../utils/readJson.ts";
import type { InsertPoint } from "../utils/arrangeFields.ts";
import type { StoredField, StoredRow } from "../utils/storedFields.ts";

interface FieldEditing {
  // The fields it begins with
  start: FieldHistory;
  // One of them, to write in at once
  firstFieldId?: string;
  // While it's saving
  isLocked: boolean;
  formRef: RefObject<HTMLFormElement | null>;
  addButtonRef: RefObject<HTMLButtonElement | null>;
}

// The fields of an entry while it's written: what's in them, where they stand, and the way back
// with Ctrl+Z
export function useFieldEditing({ start, firstFieldId, isLocked, formRef, addButtonRef }: FieldEditing) {
  const [history, dispatch] = useReducer(changeFields, start);
  const { rows, beginning, versions, origins } = history;
  // The rows Ctrl+Z stopped at
  const [stoppedRows, setStoppedRows] = useState<StoredRow[] | null>(null);
  // The field that takes the focus as soon as it's there
  const [newFieldId, setNewFieldId] = useState(firstFieldId);
  // Goes up with every word, also with those that are taken back
  const wordsRef = useRef(0);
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
  const change = useCallback((id: string, changes: JsonObject, source: WordSource = "typed") => {
    wordsRef.current += 1;
    dispatch({ type: "change", id, changes, source });
  }, []);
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
  function restart() {
    setNewFieldId(undefined);
    dispatch({ type: "restart" });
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

  function goBack(type: "undo" | "redo") {
    if (type === "undo" && isUndoBlocked(history)) {
      setStoppedRows(rows);
      return;
    }

    const active = document.activeElement;
    const openGrip = active?.closest(".field-menu") && formRef.current?.querySelector(".field-grip[aria-expanded='true']");
    const focused = (openGrip || active)?.closest<HTMLElement>(".field-editor");
    const index = focused ? getEditors().indexOf(focused) : -1;
    const knownIds = new Set(rows.flat().map((field) => field.id));
    const newFields = changeFields(history, { type }).rows.flat().filter(({ id }) => !knownIds.has(id));

    // Whoever writes goes on writing: in the text that's back, or in the same one in another row
    const isWriting = active?.matches("[contenteditable='true']") ?? false;
    const newText = newFields.findLast((field) => [...WITH_RICH_TEXT, "table"].includes(field.type));
    const writtenId = isWriting ? (newText?.id ?? (newFields.length === 0 ? focused?.dataset.id : undefined)) : undefined;
    flushSync(() => {
      setNewFieldId(writtenId);
      dispatch({ type });
    });

    // Otherwise a field that's back gets the focus. If the focused one is gone, the field in its
    // place does.
    const editors = getEditors();
    const isStillWriting = editors.some((editor) => editor.dataset.id === writtenId && editor.contains(document.activeElement));
    const returned = editors.find((editor) => !knownIds.has(editor.dataset.id ?? ""));
    if (!isStillWriting && (returned || (focused && !focused.isConnected))) {
      const same = editors.find((editor) => editor.dataset.id === focused?.dataset.id);
      const next = returned ?? same ?? editors[index] ?? editors.at(-1);
      if (!focusGrip(next?.dataset.id)) addButtonRef.current?.focus({ preventScroll: true });
    }
    announce(type === "undo" ? "Undone." : "Done again.");
  }

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const isUndo = isShortcut(event, "z");
    const isRedo = isShortcut(event, "y") || isShortcut(event, "z", true);
    const target = event.target as Element;
    const isHere = target === document.body || formRef.current?.contains(target);
    const steps = isUndo ? history.past : history.future;
    // Above a text, whose words it would have to take back. A year in a calendar isn't one of them.
    const isElsewhere = target.closest(".format-toolbar, .calendar-year") !== null;
    if (!(isUndo || isRedo) || !isHere || isElsewhere || isLocked || event.isComposing) {
      return;
    }

    const step = isUndo ? "undo" : "redo";
    const isInText = target.matches("textarea, [contenteditable='true']");
    if (steps.length === 0) {
      // From outside, the browser would take back words of some text, and couldn't bring them again
      if (!isInText) event.preventDefault();
    } else if (history.hasTyped && isInText) {
      // Words are newer than the last move, and the field itself takes those back. When it had
      // nothing left, it's the move's turn. On a Mac a line of text needs a moment for that.
      const words = wordsRef.current;
      setTimeout(() => {
        if (wordsRef.current === words) goBack(step);
      }, 50);
    } else {
      event.preventDefault();
      goBack(step);
    }
  });

  useEffect(() => {
    // On its way down, before a text can use the key for its own words
    const listener = (event: KeyboardEvent) => handleKeyDown(event);
    document.addEventListener("keydown", listener, { capture: true });
    return () => document.removeEventListener("keydown", listener, { capture: true });
  }, []);

  // For the lines outside of the fields, like the title
  // `tagsText`: when it was written in the tags
  function markTyped(tagsText?: string) {
    wordsRef.current += 1;
    dispatch({ type: "typed", tagsText });
  }

  const isUndoStopped = stoppedRows === rows;
  return {
    rows,
    beginning,
    versions,
    origins,
    newFieldId,
    isUndoStopped,
    announcement,
    change,
    adjust,
    add,
    replace,
    setAudience,
    hideAll,
    restart,
    arrange,
    remove,
    markTyped,
  };
}
