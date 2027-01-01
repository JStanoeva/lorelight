import { Editor } from "@tiptap/react";
import type { EditorOptions } from "@tiptap/react";
import { isObject } from "./readJson.ts";
import { putContent } from "./wordSteps.ts";

// The editors of all texts on the page. A field is drawn anew when it changes its row or comes back
// with Ctrl+Z, and then its text finds its editor again, with its cursor.
export interface TextEditors {
  open: (id: string, content: unknown, options: Partial<EditorOptions>) => Editor;
  // What somebody has written in it
  remember: (id: string, content: unknown) => void;
  // Something else has changed its words, like Ctrl+Z: the text takes them over
  follow: (id: string, content: unknown) => void;
  // Brings its cursor into view
  show: (id: string, hasFocus: boolean) => void;
  stayOpen: () => void;
  close: () => void;
}

export function createTextEditors(): TextEditors {
  const texts = new Map<string, { editor: Editor; content: unknown }>();
  const editors = new Set<Editor>();
  // The cursor or the selected words, as they were last with these words
  const selections = new WeakMap<object, unknown>();
  let closing: ReturnType<typeof setTimeout> | undefined;

  function setContent(id: string, editor: Editor, content: unknown) {
    texts.set(id, { editor, content });
    if (isObject(content)) selections.set(content, editor.state.selection.toJSON());
  }

  return {
    open(id, content, options) {
      const known = texts.get(id);
      // The same object: nothing has changed the words since
      if (known && known.content === content) {
        return known.editor;
      }

      const editor = new Editor({ ...options, content: content as EditorOptions["content"] });
      editor.on("transaction", ({ transaction }) => {
        const text = texts.get(id);
        if (!transaction.docChanged && text?.editor === editor) setContent(id, editor, text.content);
      });
      editors.add(editor);
      setContent(id, editor, content);
      return editor;
    },
    remember(id, content) {
      const text = texts.get(id);
      if (text) setContent(id, text.editor, content);
    },
    follow(id, content) {
      const text = texts.get(id);
      if (text && text.content !== content) {
        putContent(text.editor, content, isObject(content) ? selections.get(content) : undefined);
        setContent(id, text.editor, content);
      }
    },
    show(id, hasFocus) {
      const view = texts.get(id)?.editor.view;
      if (view && hasFocus) {
        view.focus();
        view.dispatch(view.state.tr.scrollIntoView());
      } else if (view) {
        // ProseMirror only looks for the cursor of a text that has the focus
        const { node } = view.domAtPos(view.state.selection.head);
        (node instanceof Element ? node : node.parentElement)?.scrollIntoView({ block: "nearest" });
      }
    },
    // In development, React leaves and enters each page once more
    stayOpen: () => clearTimeout(closing),
    close() {
      closing = setTimeout(() => editors.forEach((editor) => editor.destroy()));
    },
  };
}
