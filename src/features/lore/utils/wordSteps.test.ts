import { EditorState } from "@tiptap/pm/state";
import { Editor, getSchema } from "@tiptap/react";
import { describe, expect, it, vi } from "vitest";
import { TEXT_EXTENSIONS, toContent } from "./textEditor.ts";
import { asOwnStep, isPutBack, isTyping, putContent } from "./wordSteps.ts";

const schema = getSchema(TEXT_EXTENSIONS);
const doc = (...words: string[]) => ({
  type: "doc",
  content: words.map((text) => ({ type: "paragraph", ...(text && { content: [{ type: "text", text }] }) })),
});

describe("isTyping", () => {
  const begin = () => EditorState.create({ doc: schema.nodeFromJSON(doc("One bell")) }).tr;

  it("is true for letters that come or go, and for a new line", () => {
    expect(isTyping(begin().insertText("s", 9))).toBe(true);
    expect(isTyping(begin().delete(8, 9))).toBe(true);
    expect(isTyping(begin().split(5))).toBe(true);
  });

  it("is false for formats, for pasted words and for what was chosen", () => {
    expect(isTyping(begin().addMark(1, 4, schema.marks.bold.create()))).toBe(false);
    expect(isTyping(begin().insertText("s", 9).setMeta("uiEvent", "paste"))).toBe(false);
    expect(isTyping(asOwnStep(begin()).insertText("s", 9))).toBe(false);
  });
});

describe("putContent", () => {
  it("takes over other words, without telling the page that somebody has written", () => {
    const editor = new Editor({ element: null, extensions: TEXT_EXTENSIONS, content: doc("One", "Two", "Three") });
    const onUpdate = vi.fn();
    const onTransaction = vi.fn();
    editor.on("update", onUpdate);
    editor.on("transaction", onTransaction);

    putContent(editor, doc("One", "Twofold", "Three"));
    expect(toContent(editor.getJSON())).toEqual(doc("One", "Twofold", "Three"));
    expect(onUpdate).not.toHaveBeenCalled();
    expect(isPutBack(onTransaction.mock.lastCall?.[0].transaction)).toBe(true);
    // Behind "Twofold"
    expect(editor.state.selection.toJSON()).toEqual({ type: "text", anchor: 13, head: 13 });

    putContent(editor, doc("One", "Two", "Three, bee"));
    putContent(editor, doc("One", "Two", "Three"));
    expect(editor.state.selection.anchor).toBe(16);

    putContent(editor, doc("One", "Two", "Three!"), { type: "text", anchor: 6, head: 9 });
    expect(editor.state.selection.toJSON()).toEqual({ type: "text", anchor: 6, head: 9 });
  });

  it("leaves the cursor alone when the words are the same, and empties a text without words", () => {
    const editor = new Editor({ element: null, extensions: TEXT_EXTENSIONS, content: doc("One bell") });
    editor.commands.setTextSelection(3);

    putContent(editor, doc("One bell"));
    expect(editor.state.selection.anchor).toBe(3);
    putContent(editor, undefined);
    expect(editor.state.doc.textContent).toBe("");
  });
});
