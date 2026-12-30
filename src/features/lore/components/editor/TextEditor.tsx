import { useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { Ref } from "react";
import type { JSONContent } from "@tiptap/react";
import type { LoreNames } from "../../hooks/useLoreNames.ts";
import { useWordEditor } from "../../hooks/useWordEditor.ts";
import type { WordSource } from "../../utils/fieldHistory.ts";
import { formatAll, getCommonLook, getUnalignedText, setLineSize } from "../../utils/formatText.ts";
import type { LineSize } from "../../utils/formatText.ts";
import { readRichText } from "../../utils/richText.ts";
import {
  canEditText,
  drawSpacing,
  NOTE_EXTENSIONS,
  splitAtCursor,
  splitAtDivider,
  TEXT_EXTENSIONS,
  toContent,
} from "../../utils/textEditor.ts";
import type { TextEditors } from "../../utils/textEditors.ts";
import { getTextSpacing } from "../../utils/textSpacing.ts";
import RichText from "../body/RichText.tsx";
import EditorFrame from "./EditorFrame.tsx";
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
  names: LoreNames;
  toolsRef: Ref<TextTools>;
  onChange: (content: JSONContent, source: WordSource) => void;
  // "---" was typed, with this text before and after it
  onDivide: (parts: NonNullable<ReturnType<typeof splitAtDivider>>) => void;
  // Opens the dialog for a link to another site
  onEditLink: (link: EditedLink) => void;
}

// A formatted text that's written right where it's read
export default function TextEditor(props: TextEditorProps) {
  const { content, spacing, names } = props;
  const [canEdit] = useState(() => canEditText(content));

  if (canEdit) {
    return <WritableText {...props} />;
  }

  return (
    <div>
      <RichText blocks={readRichText(content)} spacing={getTextSpacing(spacing)} linkedLore={names.linkedLore} />
      <p className="field-hint mt-2">This text holds something that can&apos;t be edited here. It stays as it is.</p>
    </div>
  );
}

function WritableText(props: TextEditorProps) {
  const { id, editors, label, placeholder, content, spacing, hasHeadings, isLocked, shouldFocus, isUnderDivider } = props;
  const { names, toolsRef, onChange, onDivide, onEditLink } = props;
  const isKeyHeldRef = useRef(false);

  const editor = useWordEditor({
    id,
    editors,
    content,
    extensions: hasHeadings ? TEXT_EXTENSIONS : NOTE_EXTENSIONS,
    label,
    className: "rich-text",
    names,
    isLocked,
    shouldFocus,
    onUpdate(newContent, source, { transaction }) {
      onChange(newContent, source);

      const canDivide = source === "typed" && !editor.view.composing && !isKeyHeldRef.current;
      const parts = canDivide ? splitAtDivider(editor.state, transaction.before) : null;
      if (parts && (parts.head || !isUnderDivider)) onDivide(parts);
    },
  });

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

  const { letters, lines, paragraph } = getTextSpacing(spacing);
  useLayoutEffect(() => {
    drawSpacing(editor, { letters, lines });
  }, [editor, letters, lines]);

  return (
    <EditorFrame
      editor={editor}
      projectLore={names.projectLore}
      isLocked={isLocked}
      hasHeadings={hasHeadings}
      style={{
        // In quotes, because CSS shows it
        "--placeholder": JSON.stringify(placeholder),
        "--paragraph-gap": paragraph === undefined ? undefined : `${paragraph}em`,
      }}
      onEditLink={onEditLink}
      onKeyDown={(event) => {
        isKeyHeldRef.current = event.repeat;
      }}
    />
  );
}
