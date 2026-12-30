import { useLayoutEffect, useState } from "react";
import type { KeyboardEvent, ReactNode, RefObject } from "react";
import type { Editor } from "@tiptap/react";
import Icon from "../../../../shared/components/Icon.tsx";
import { isShortcut } from "../../../../shared/utils/isShortcut.ts";
import { ALIGN_CHOICES, SIZE_CHOICES, TONE_CHOICES } from "../../constants/textChoices.ts";
import { clearFormats, setLineAlign, setLineSize, setTone } from "../../utils/formatText.ts";
import type { TextLook } from "../../utils/formatText.ts";
import { getToolbarPlace } from "../../utils/toolbarPlace.ts";
import { followWindow, measureWindow } from "../../utils/windowView.ts";
import ChoiceRow from "./ChoiceRow.tsx";

type RowName = "size" | "tone" | "align";

interface FormatToolbarProps {
  ref: RefObject<HTMLDivElement | null>;
  editor: Editor;
  // Of the selected words
  look: TextLook;
  hasHeadings: boolean;
  hasLists: boolean;
  onEditLink: () => void;
}

// Where the selected words are in the window. Over several lines they take the whole width.
function measureWords({ view }: Editor, { from, to }: TextLook) {
  const start = view.coordsAtPos(from);
  const end = view.coordsAtPos(to, -1);
  const isOneLine = end.top < start.bottom;
  const { left, right } = isOneLine
    ? { left: Math.min(start.left, end.left), right: Math.max(start.right, end.right) }
    : view.dom.getBoundingClientRect();
  return { top: Math.min(start.top, end.top), bottom: Math.max(start.bottom, end.bottom), left, right };
}

// Appears above the words that are selected in a text
export default function FormatToolbar({ ref, editor, look, hasHeadings, hasLists, onEditLink }: FormatToolbarProps) {
  const [openRow, setOpenRow] = useState<RowName | null>(null);
  const { commands } = editor;

  // `look` changes with the selected words and with their format, and both can move them
  useLayoutEffect(() => {
    const toolbar = ref.current;
    if (!toolbar) {
      return;
    }

    function place(element: HTMLElement) {
      const size = { width: element.offsetWidth, height: element.offsetHeight };
      // Phones have a menu of their own above selected words
      const isTouched = window.matchMedia("(pointer: coarse)").matches;
      const spot = getToolbarPlace(measureWords(editor, look), size, measureWindow(), isTouched);
      // Hidden, it would lose the focus
      if (!spot && element.contains(document.activeElement)) return;
      element.style.visibility = spot ? "" : "hidden";
      if (spot) {
        Object.assign(element.style, { left: `${spot.left}px`, top: `${spot.top}px` });
      }
    }

    if (!toolbar.matches(":popover-open")) {
      toolbar.showPopover();
    }
    return followWindow(() => place(toolbar));
  }, [ref, editor, look, openRow]);

  // Whenever it goes, the text has the focus again
  useLayoutEffect(() => {
    const toolbar = ref.current;
    return () => {
      if (toolbar?.contains(document.activeElement)) editor.view.focus();
    };
  }, [ref, editor]);

  // Writing goes on in the text, with the same words selected
  function format(change: () => void) {
    change();
    setOpenRow(null);
    editor.view.focus();
  }

  // Escape goes back one step: to the button of the open row, then to the text
  function handleKeyDown(event: KeyboardEvent) {
    const isRedo = isShortcut(event, "y") || isShortcut(event, "z", true);
    if (isRedo || isShortcut(event, "z")) {
      event.preventDefault();
      format(isRedo ? commands.redo : commands.undo);
      return;
    }

    if (event.key !== "Escape") {
      return;
    }

    event.stopPropagation();
    if (openRow) {
      ref.current?.querySelector<HTMLElement>("[aria-expanded='true']")?.focus();
      setOpenRow(null);
    } else {
      editor.view.focus();
    }
  }

  function renderButton(label: string, isOn: boolean | undefined, content: ReactNode, change: () => void) {
    return (
      <button type="button" aria-label={label} title={label} aria-pressed={isOn} onClick={() => format(change)}>
        {content}
      </button>
    );
  }

  function renderRowButton(row: RowName, label: string, content: ReactNode) {
    const isOpen = openRow === row;
    return (
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-expanded={isOpen}
        onClick={() => setOpenRow(isOpen ? null : row)}
      >
        {content}
      </button>
    );
  }

  return (
    // The words stay selected, because a press on a button doesn't take the focus out of the text
    <div
      ref={ref}
      popover="manual"
      role="group"
      aria-label="Text formatting"
      dir="ltr"
      className="format-toolbar"
      onMouseDown={(event) => event.preventDefault()}
      onKeyDown={handleKeyDown}
    >
      <div className="format-buttons">
        {hasHeadings && renderRowButton("size", "Text or heading", <Icon name="heading" />)}
        {renderRowButton("tone", "Text colour", <span className="format-ink" data-tone={look.tone}>A</span>)}
        {renderButton("Bold", look.isBold, <b>B</b>, () => commands.toggleBold())}
        {renderButton("Italic", look.isItalic, <i>I</i>, () => commands.toggleItalic())}
        {renderButton("Underline", look.isUnderlined, <u>U</u>, () => commands.toggleUnderline())}
        {renderButton("Strikethrough", look.isStruck, <s>S</s>, () => commands.toggleStrike())}
        {hasLists && renderButton("Bulleted list", look.list === "bulletList", <Icon name="list" size={17} />, () => commands.toggleBulletList())}
        {hasLists && renderButton("Numbered list", look.list === "orderedList", <Icon name="numbers" size={17} />, () => commands.toggleOrderedList())}
        {renderButton("Link", look.link !== "", <Icon name="link" size={17} />, onEditLink)}
        {renderButton("Clear formatting", undefined, <Icon name="clear" size={17} />, () => clearFormats(editor))}
        {renderRowButton("align", "Text alignment", <Icon name="alignLeft" size={17} />)}
      </div>

      {openRow === "size" && (
        <ChoiceRow
          label="Text style"
          choices={SIZE_CHOICES}
          chosen={look.size}
          onChoose={(size) => format(() => setLineSize(editor, size))}
        />
      )}
      {openRow === "tone" && (
        <ChoiceRow
          label="Text colour"
          choices={TONE_CHOICES}
          chosen={look.tone}
          onChoose={(tone) => format(() => setTone(editor, tone))}
        >
          <button
            type="button"
            aria-label="Default text colour"
            title="Default text colour"
            aria-pressed={!look.tone}
            onClick={() => format(() => setTone(editor, null))}
          >
            <Icon name="nothing" />
          </button>
        </ChoiceRow>
      )}
      {openRow === "align" && (
        <ChoiceRow
          label="Text alignment"
          choices={ALIGN_CHOICES}
          chosen={look.align}
          onChoose={(align) => format(() => setLineAlign(editor, align))}
        />
      )}
    </div>
  );
}
