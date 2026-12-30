import { useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, FocusEvent, KeyboardEvent, Ref } from "react";
import { EditorContent, useEditorState } from "@tiptap/react";
import type { EditorEvents, JSONContent } from "@tiptap/react";
import { isShortcut } from "../../../../shared/utils/isShortcut.ts";
import type { WordSource } from "../../utils/fieldHistory.ts";
import { formatAll, getCommonLook, getTextLook, getUnalignedText, setLineSize, setLink } from "../../utils/formatText.ts";
import type { LineSize } from "../../utils/formatText.ts";
import type { LinkedLoreById } from "../../utils/linkedLore.ts";
import { readText } from "../../utils/readJson.ts";
import { readRichText } from "../../utils/richText.ts";
import {
  canEditText,
  drawSpacing,
  getWordSource,
  NOTE_EXTENSIONS,
  splitAtCursor,
  splitAtDivider,
  TEXT_EXTENSIONS,
  toContent,
} from "../../utils/textEditor.ts";
import type { TextEditors } from "../../utils/textEditors.ts";
import { getTextSpacing } from "../../utils/textSpacing.ts";
import RichText from "../body/RichText.tsx";
import FormatToolbar from "./FormatToolbar.tsx";
import type { EditedLink } from "./WebLinkDialog.tsx";

// What the menu of the field does with its text
export interface TextTools {
  // The text before and after the cursor, or null without words on both sides
  split: () => ReturnType<typeof splitAtCursor>;
  // Of all its lines. Undefined when they differ.
  getSize: () => LineSize | undefined;
  setSize: (size: LineSize) => void;
  // The text when all lines have the alignment of the field. Null when they already do.
  getUnaligned: () => JSONContent | null;
}

interface TextEditorProps {
  // Of its field
  id: string;
  editors: TextEditors;
  label: string;
  placeholder: string;
  // As it's stored
  content: unknown;
  spacing: unknown;
  hasHeadings: boolean;
  isLocked: boolean;
  shouldFocus: boolean;
  // Then "---" on its first line stays as it is
  isUnderDivider: boolean;
  linkedLore: LinkedLoreById;
  toolsRef: Ref<TextTools>;
  onChange: (content: JSONContent, source: WordSource) => void;
  // "---" was typed, with this text before and after it
  onDivide: (parts: NonNullable<ReturnType<typeof splitAtDivider>>) => void;
  // Opens the dialog for a link to another site
  onEditLink: (link: EditedLink) => void;
}

// ProseMirror scrolls to the cursor by itself and doesn't know the page's scroll-padding, so after an
// Enter the cursor could hide behind the row with Save
const cursorRoom = {
  get top() {
    return parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  },
  get bottom() {
    return parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0;
  },
  left: 0,
  right: 0,
};

// A formatted text that's written right where it's read
export default function TextEditor(props: TextEditorProps) {
  const { content, spacing, linkedLore } = props;
  const [canEdit] = useState(() => canEditText(content));

  if (canEdit) {
    return <WritableText {...props} />;
  }

  return (
    <div>
      <RichText blocks={readRichText(content)} spacing={getTextSpacing(spacing)} linkedLore={linkedLore} />
      <p className="field-hint mt-2">This text holds something that can&apos;t be edited here. It stays as it is.</p>
    </div>
  );
}

function WritableText(props: TextEditorProps) {
  const { id, editors, label, placeholder, content, spacing, hasHeadings, isLocked, shouldFocus, isUnderDivider } = props;
  const { toolsRef, onChange, onDivide, onEditLink } = props;
  const toolbarRef = useRef<HTMLDivElement>(null);
  const isKeyHeldRef = useRef(false);
  // In the text or in the toolbar above its words
  const [hasFocus, setHasFocus] = useState(false);
  const [isNew] = useState(shouldFocus);

  // From here on the editor keeps the text itself
  const [editor] = useState(() =>
    editors.open(id, content, {
      extensions: hasHeadings ? TEXT_EXTENSIONS : NOTE_EXTENSIONS,
      // Tiptap's own styles would win over ours, and lines would break in other places than for readers
      injectCSS: false,
      editorProps: {
        attributes: {
          class: "rich-text",
          role: "textbox",
          "aria-multiline": "true",
          "aria-label": label,
          "aria-keyshortcuts": "Alt+F10",
        },
        scrollThreshold: cursorRoom,
        scrollMargin: cursorRoom,
      },
    }),
  );
  const look = useEditorState({ editor, selector: (state) => getTextLook(state.editor) });

  const handleUpdate = useEffectEvent(({ transaction }: EditorEvents["update"]) => {
    const source = getWordSource(transaction);
    // Not the transaction's text, which doesn't have the links yet that Tiptap makes of typed addresses
    const newContent = toContent(editor.getJSON());
    editors.remember(id, newContent);
    onChange(newContent, source);

    const canDivide = source === "typed" && !editor.view.composing && !isKeyHeldRef.current;
    const parts = canDivide ? splitAtDivider(editor.state, transaction.before) : null;
    if (parts && (parts.head || !isUnderDivider)) onDivide(parts);
  });

  useEffect(() => {
    const listener = (event: EditorEvents["update"]) => handleUpdate(event);
    editor.on("update", listener);
    return () => {
      editor.off("update", listener);
    };
  }, [editor]);

  // At once, so the letters that are typed meanwhile aren't lost
  useLayoutEffect(() => {
    if (isNew) {
      editor.view.focus();
      editor.view.dispatch(editor.state.tr.scrollIntoView());
    }
  }, [editor, isNew]);

  useImperativeHandle(
    toolsRef,
    () => ({
      split: () => splitAtCursor(editor.state),
      getSize: () => getCommonLook(editor.state.doc).size,
      setSize: (size) => formatAll(editor, () => setLineSize(editor, size)),
      getUnaligned: () => {
        const text = getUnalignedText(editor.state);
        return text && toContent(text.toJSON());
      },
    }),
    [editor],
  );

  if (isLocked && hasFocus) {
    setHasFocus(false);
  }

  // false: nothing was written, so `update` stays quiet
  useEffect(() => {
    if (!isLocked) {
      return;
    }

    const hadFocus = editor.view.hasFocus();
    editor.setEditable(false, false);
    return () => {
      editor.setEditable(true, false);
      // It couldn't be saved, so writing goes on
      if (hadFocus && document.activeElement === document.body) editor.view.focus();
    };
  }, [editor, isLocked]);

  const { letters, lines, paragraph } = getTextSpacing(spacing);
  useLayoutEffect(() => {
    drawSpacing(editor, { letters, lines });
  }, [editor, letters, lines]);

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setHasFocus(false);
    }
  }

  function editLink() {
    onEditLink({
      address: readText(editor.getAttributes("link").href),
      onChoose: (address) => setLink(editor, address),
      // The dialog gives the focus back, but not the selected words
      onClosed: () => editor.view.focus(),
    });
  }

  function handleKeyDown(event: KeyboardEvent) {
    isKeyHeldRef.current = event.repeat;
    if (isShortcut(event, "k") && !isLocked) {
      event.preventDefault();
      editLink();
    } else if (event.altKey && event.key === "F10") {
      event.preventDefault();
      toolbarRef.current?.querySelector("button")?.focus();
    }
  }

  const style: CSSProperties & Record<`--${string}`, string | undefined> = {
    // In quotes, because CSS shows it
    "--placeholder": JSON.stringify(placeholder),
    "--paragraph-gap": paragraph === undefined ? undefined : `${paragraph}em`,
  };

  return (
    <div
      className="text-editor"
      style={style}
      onFocus={() => setHasFocus(true)}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
    >
      <EditorContent editor={editor} />
      {look.hasWords && hasFocus && !isLocked && (
        <FormatToolbar ref={toolbarRef} editor={editor} look={look} hasHeadings={hasHeadings} onEditLink={editLink} />
      )}
    </div>
  );
}
