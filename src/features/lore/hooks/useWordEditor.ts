import { useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import type { Editor, EditorEvents, Extensions, JSONContent } from "@tiptap/react";
import { drawMentions } from "../utils/mentionNode.ts";
import type { MentionNames } from "../utils/mentionNode.ts";
import { toContent } from "../utils/textEditor.ts";
import type { TextEditors } from "../utils/textEditors.ts";

interface WordEditorOptions {
  // Of its field
  id: string;
  editors: TextEditors;
  // As it's stored
  content: unknown;
  extensions: Extensions;
  label: string;
  className: string;
  names: MentionNames;
  isLocked: boolean;
  shouldFocus: boolean;
  onUpdate: (content: JSONContent, event: EditorEvents["update"]) => void;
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

// What the editors of a text and of a table have in common. The editor keeps the words itself, and the
// page hears of each change.
export function useWordEditor(options: WordEditorOptions): Editor {
  const { id, editors, content, extensions, label, className, names, isLocked, shouldFocus, onUpdate } = options;
  const [isNew] = useState(shouldFocus);
  const [editor] = useState(() =>
    editors.open(id, content, {
      extensions,
      // Tiptap's own styles would win over ours, and lines would break in other places than for readers
      injectCSS: false,
      editorProps: {
        attributes: {
          class: className,
          role: "textbox",
          "aria-multiline": "true",
          "aria-autocomplete": "list",
          "aria-label": label,
          "aria-keyshortcuts": "Alt+F10",
        },
        scrollThreshold: cursorRoom,
        scrollMargin: cursorRoom,
      },
    }),
  );

  const handleUpdate = useEffectEvent((event: EditorEvents["update"]) => {
    // Not the transaction's text, which doesn't have the links yet that Tiptap makes of typed addresses
    const newContent = toContent(editor.getJSON());
    editors.remember(id, newContent);
    // At once, so the page never draws older words than those in the editor
    flushSync(() => onUpdate(newContent, event));
  });

  useEffect(() => {
    const listener = (event: EditorEvents["update"]) => handleUpdate(event);
    editor.on("update", listener);
    return () => {
      editor.off("update", listener);
    };
  }, [editor]);

  useLayoutEffect(() => editors.follow(id, content), [editors, id, content]);

  useLayoutEffect(() => drawMentions(editor, names), [editor, names]);

  // At once, so the letters that are typed meanwhile aren't lost
  useLayoutEffect(() => {
    if (isNew) {
      editor.view.focus();
      editor.view.dispatch(editor.state.tr.scrollIntoView());
    }
  }, [editor, isNew]);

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

  return editor;
}
