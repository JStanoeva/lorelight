import { Editor } from "@tiptap/react";
import type { EditorOptions } from "@tiptap/react";

// The editors of all texts on the page. A field is drawn anew when it changes its row or comes back
// with Ctrl+Z, and then its text finds its editor again: with its cursor, and with everything it can
// still take back.
export interface TextEditors {
  open: (id: string, content: unknown, options: Partial<EditorOptions>) => Editor;
  // The text of an editor, as it was last stored
  remember: (id: string, content: unknown) => void;
  stayOpen: () => void;
  close: () => void;
}

export function createTextEditors(): TextEditors {
  const texts = new Map<string, { editor: Editor; content: unknown }>();
  const editors = new Set<Editor>();
  let closing: ReturnType<typeof setTimeout> | undefined;

  return {
    open(id, content, options) {
      const known = texts.get(id);
      // The same object: nothing has changed the words since
      if (known && known.content === content) {
        return known.editor;
      }

      const editor = new Editor({ ...options, content: content as EditorOptions["content"] });
      editors.add(editor);
      texts.set(id, { editor, content });
      return editor;
    },
    remember(id, content) {
      const text = texts.get(id);
      if (text) texts.set(id, { ...text, content });
    },
    // In development, React leaves and enters each page once more
    stayOpen: () => clearTimeout(closing),
    close() {
      closing = setTimeout(() => editors.forEach((editor) => editor.destroy()));
    },
  };
}
