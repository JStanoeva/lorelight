import { useEffect, useImperativeHandle, useState } from "react";
import type { CSSProperties, Ref } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import type { JSONContent, UseEditorOptions } from "@tiptap/react";
import type { WordSource } from "../../utils/fieldHistory.ts";
import type { LinkedLoreById } from "../../utils/linkedLore.ts";
import { readRichText } from "../../utils/richText.ts";
import { canEditText, getWordSource, splitAtCursor, TEXT_EXTENSIONS } from "../../utils/textEditor.ts";
import { getTextSpacing } from "../../utils/textSpacing.ts";
import RichText from "../body/RichText.tsx";

// Gives the text before and after the cursor, or null without words on both sides
export type SplitText = () => ReturnType<typeof splitAtCursor>;

interface TextEditorProps {
  label: string;
  placeholder: string;
  // As it's stored
  content: unknown;
  spacing: unknown;
  isLocked: boolean;
  shouldFocus: boolean;
  linkedLore: LinkedLoreById;
  splitRef: Ref<SplitText>;
  onChange: (content: JSONContent, source: WordSource) => void;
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

function WritableText({ label, placeholder, content, isLocked, shouldFocus, splitRef, onChange }: TextEditorProps) {
  // From here on the editor keeps the text itself
  const [firstOptions] = useState<UseEditorOptions>(() => ({
    extensions: TEXT_EXTENSIONS,
    content: content as JSONContent | undefined,
    autofocus: shouldFocus && "end",
    editorProps: {
      attributes: { class: "rich-text", role: "textbox", "aria-multiline": "true", "aria-label": label },
      scrollThreshold: cursorRoom,
      scrollMargin: cursorRoom,
    },
  }));
  const editor = useEditor({
    ...firstOptions,
    onUpdate: (event) => onChange(event.editor.getJSON(), getWordSource(event.transaction)),
  });

  useImperativeHandle(splitRef, () => () => splitAtCursor(editor.state), [editor]);

  // useEditor ignores a changed `editable`. false: nothing was written, so onUpdate stays quiet.
  useEffect(() => {
    editor.setEditable(!isLocked, false);
  }, [editor, isLocked]);

  // In quotes, because CSS shows it
  const style: CSSProperties & Record<`--${string}`, string> = { "--placeholder": JSON.stringify(placeholder) };

  return <EditorContent editor={editor} className="text-editor" style={style} />;
}
