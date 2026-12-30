import { Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import { describe, expect, it } from "vitest";
import {
  clearFormats,
  getCommonLook,
  getTextLook,
  getUnalignedText,
  setLineAlign,
  setLineSize,
  setLink,
  setTone,
} from "./formatText.ts";
import { TEXT_EXTENSIONS, toContent } from "./textEditor.ts";

const text = (words: string, ...marks: object[]) => ({ type: "text", text: words, ...(marks.length > 0 && { marks }) });
const line = (words: string, attrs?: object) => ({ type: "paragraph", ...(attrs && { attrs }), content: [text(words)] });
const heading = (words: string, attrs: object) => ({ ...line(words, attrs), type: "heading" });
const list = (...items: object[]) => ({
  type: "bulletList",
  content: items.map((item) => ({ type: "listItem", content: [item] })),
});

// An editor without a page, with everything between the two positions selected
function open(content: object[], from: number, to: number) {
  const editor = new Editor({ element: null, extensions: TEXT_EXTENSIONS, content: { type: "doc", content } });
  editor.commands.setTextSelection({ from, to });
  return editor;
}

const read = (editor: Editor) => toContent(editor.getJSON()).content as JSONContent[];

describe("setLineSize", () => {
  it("makes headings of the selected lines, and lines of headings", () => {
    const editor = open([line("One", { textAlign: "center" }), line("Two"), line("Three")], 2, 7);

    setLineSize(editor, 2);
    expect(read(editor)).toEqual([heading("One", { textAlign: "center", level: 2 }), heading("Two", { level: 2 }), line("Three")]);
    expect(getTextLook(editor)).toMatchObject({ size: 2, align: "center" });

    setLineSize(editor, 0);
    expect(read(editor)).toEqual([line("One", { textAlign: "center" }), line("Two"), line("Three")]);
  });

  it("does nothing when all selected lines have that size, so a list stays one", () => {
    const content = [line("One"), list(line("Two"), line("Three"))];
    const editor = open(content, 1, 15);

    setLineSize(editor, 0);
    expect(read(editor)).toEqual(content);
  });

  it("ends a list where a heading begins", () => {
    const editor = open([list(line("One"), line("Two"))], 4, 5);

    setLineSize(editor, 1);
    expect(read(editor)).toEqual([heading("One", { level: 1 }), list(line("Two"))]);
  });
});

describe("setLineAlign", () => {
  it("aligns the selected lines, in lists too", () => {
    const editor = open([line("One"), list(line("Two"))], 2, 10);

    setLineAlign(editor, "right");
    expect(read(editor)).toEqual([line("One", { textAlign: "right" }), list(line("Two", { textAlign: "right" }))]);
  });
});

describe("getUnalignedText", () => {
  it("gives the text without the alignments of its lines, and changes nothing yet", () => {
    const editor = open([line("One", { textAlign: "right" }), list(line("Two", { textAlign: "center" }))], 1, 1);
    const before = read(editor);

    expect(toContent(getUnalignedText(editor.state)?.toJSON()).content).toEqual([line("One"), list(line("Two"))]);
    expect(read(editor)).toEqual(before);
  });

  it("is null when no line has one", () => {
    expect(getUnalignedText(open([line("One")], 1, 1).state)).toBeNull();
  });
});

describe("setTone", () => {
  it("changes the colour of words, and takes it away", () => {
    const editor = open([line("One bell")], 5, 9);

    setTone(editor, "rose");
    setTone(editor, "blue");
    expect(read(editor)[0].content).toEqual([text("One "), text("bell", { type: "color", attrs: { name: "blue" } })]);
    expect(getTextLook(editor).tone).toBe("blue");

    setTone(editor, null);
    expect(read(editor)).toEqual([line("One bell")]);
  });
});

describe("clearFormats", () => {
  it("leaves plain paragraphs", () => {
    const words = [text("One", { type: "bold" }, { type: "color", attrs: { name: "rose" } })];
    const lines = [{ ...heading("", { level: 1, textAlign: "center" }), content: words }, list(line("Two"))];
    const editor = open(lines, 1, 10);

    clearFormats(editor);
    expect(read(editor)).toEqual([line("One"), line("Two")]);
  });
});

describe("setLink", () => {
  const link = (href: string) => ({ type: "link", attrs: { href } });

  it("links the selected words, and changes all of a link the cursor stands in", () => {
    const editor = open([line("One bell")], 5, 9);

    setLink(editor, "https://example.com");
    expect(read(editor)[0].content).toEqual([text("One "), text("bell", link("https://example.com"))]);

    editor.commands.setTextSelection(7);
    setLink(editor, "https://example.org");
    expect(read(editor)[0].content).toEqual([text("One "), text("bell", link("https://example.org"))]);

    setLink(editor, null);
    expect(read(editor)).toEqual([line("One bell")]);
  });

  it("writes the address itself where nothing is selected", () => {
    const editor = open([line("One ")], 5, 5);

    setLink(editor, "mailto:mira@example.com");
    expect(read(editor)[0].content).toEqual([text("One "), text("mira@example.com", link("mailto:mira@example.com"))]);
  });
});

describe("getCommonLook", () => {
  it("is undefined where the lines differ", () => {
    const { doc } = open([line("One", { textAlign: "center" }), heading("Two", { level: 3, textAlign: "center" })], 1, 1).state;

    expect(getCommonLook(doc)).toEqual({ size: undefined, align: "center" });
  });
});
