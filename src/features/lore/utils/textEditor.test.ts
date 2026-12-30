import { describe, expect, it } from "vitest";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { getSchema } from "@tiptap/react";
import { canEditText, splitAtCursor, splitAtDivider, TEXT_EXTENSIONS, toContent } from "./textEditor.ts";

const paragraph = { type: "paragraph", content: [{ type: "text", text: "It rings." }] };

describe("canEditText", () => {
  it("is true for a new text and for everything the editor can write", () => {
    const bold = { type: "text", text: "once", marks: [{ type: "bold" }] };
    const list = { type: "bulletList", content: [{ type: "listItem", content: [paragraph] }] };

    expect(canEditText(undefined)).toBe(true);
    expect(canEditText({ type: "doc", content: [paragraph, { type: "paragraph", content: [bold] }, list] })).toBe(true);
  });

  it("knows headings, colours, links and alignments", () => {
    const marks = [
      { type: "link", attrs: { href: "https://example.com" } },
      { type: "color", attrs: { name: "rose" } },
    ];
    const heading = { type: "heading", attrs: { level: 3, textAlign: "right" }, content: [{ type: "text", text: "Bell", marks }] };

    expect(canEditText({ type: "doc", content: [heading, { ...paragraph, attrs: { textAlign: "center" } }] })).toBe(true);
  });

  it("doesn't mind empty lists of words, or formats in another order", () => {
    const marks = [{ type: "strike" }, { type: "italic" }, { type: "bold" }];
    const words = { type: "text", text: "once", marks };

    expect(canEditText({ type: "doc", content: [{ type: "paragraph", content: [] }] })).toBe(true);
    expect(canEditText({ type: "doc", content: [{ type: "paragraph", attrs: {}, content: [words] }] })).toBe(true);
  });

  it("is false for anything it would lose", () => {
    const timeline = { type: "timeline", attrs: { id: "7d0a", label: "The siege" } };
    const colour = { type: "text", text: "red", marks: [{ type: "ink", attrs: { tone: "rose" } }] };

    expect(canEditText({ type: "doc", content: [{ type: "paragraph", content: [timeline] }] })).toBe(false);
    expect(canEditText({ type: "doc", content: [{ type: "paragraph", content: [colour] }] })).toBe(false);
    expect(canEditText({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "" }] }] })).toBe(false);
    expect(canEditText({ type: "doc", content: [{ ...paragraph, attrs: { indent: 2 } }] })).toBe(false);
    expect(canEditText("It rings.")).toBe(false);
  });
});

describe("toContent", () => {
  it("leaves out what a paragraph or a link doesn't have", () => {
    const link = { type: "text", text: "bell", marks: [{ type: "link", attrs: { href: "https://example.com" } }, { type: "bold" }] };
    const stored = {
      type: "doc",
      content: [
        { type: "paragraph" },
        { type: "heading", attrs: { level: 2 }, content: [link] },
        { type: "paragraph", attrs: { textAlign: "center" }, content: [{ type: "text", text: "It rings." }] },
      ],
    };

    expect(toContent(getSchema(TEXT_EXTENSIONS).nodeFromJSON(stored).toJSON())).toEqual(stored);
  });
});

describe("splitAtDivider", () => {
  const schema = getSchema(TEXT_EXTENSIONS);
  const line = (text = "") => ({ type: "paragraph", ...(text && { content: [{ type: "text", text }] }) });
  const doc = (...content: object[]) => ({ type: "doc", content });

  // Types `typed` at the end of the paragraph that starts at `position`
  function type(content: object, position: number, typed = "-") {
    const state = EditorState.create({ doc: schema.nodeFromJSON(content) });
    const end = state.doc.resolve(position).end();
    const cursor = state.tr.setSelection(TextSelection.create(state.doc, end));
    const before = state.apply(cursor);
    return splitAtDivider(before.apply(before.tr.insertText(typed)), before.doc);
  }

  it("gives the text before and after a line of three hyphens", () => {
    expect(type(doc(line("One"), line("--"), line("Two")), 6)).toEqual({ head: doc(line("One")), tail: doc(line("Two")) });
    expect(type(doc(line("One"), line("—")), 6)).toEqual({ head: doc(line("One")), tail: undefined });
    expect(type(doc(line("--")), 1)).toEqual({ head: undefined, tail: undefined });
  });

  it("leaves out the empty line around it, but only that one", () => {
    const content = doc(line("One"), line(), line(), line("--"), line(), line("Two"));

    expect(type(content, 10)).toEqual({ head: doc(line("One"), line()), tail: doc(line("Two")) });
  });

  it("is null in a line with other words, in a list, and for anything but typing", () => {
    const list = { type: "bulletList", content: [{ type: "listItem", content: [line("--")] }] };

    expect(type(doc(line("A --")), 1)).toBeNull();
    expect(type(doc(line("---")), 1)).toBeNull();
    expect(type(doc(list), 3)).toBeNull();
    const state = EditorState.create({ doc: schema.nodeFromJSON(doc(line("---"))) });
    expect(splitAtDivider(state, state.doc)).toBeNull();
  });
});

describe("splitAtCursor", () => {
  const schema = getSchema(TEXT_EXTENSIONS);
  const line = (text: string) => ({ type: "paragraph", ...(text && { content: [{ type: "text", text }] }) });
  const item = (...content: object[]) => ({ type: "listItem", content });
  const split = (content: object[], position: number) => {
    const doc = schema.nodeFromJSON({ type: "doc", content });
    return splitAtCursor({ doc, selection: TextSelection.create(doc, position) });
  };

  it("cuts a line in two, with its formats", () => {
    const bold = { type: "text", text: "It rings", marks: [{ type: "bold" }] };
    const [head, tail] = split([{ type: "paragraph", content: [bold] }], 3) ?? [];

    expect(head).toEqual({ type: "doc", content: [{ type: "paragraph", content: [{ ...bold, text: "It" }] }] });
    expect(tail).toEqual({ type: "doc", content: [{ type: "paragraph", content: [{ ...bold, text: " rings" }] }] });
  });

  it("leaves no empty line where the cursor stood at the edge of one", () => {
    const halves = [
      { type: "doc", content: [line("One")] },
      { type: "doc", content: [line("Two")] },
    ];
    expect(split([line("One"), line("Two")], 4)).toEqual(halves);
    expect(split([line("One"), line("Two")], 6)).toEqual(halves);
  });

  it("cuts lists between their items, and inside of an inner one", () => {
    const list = { type: "bulletList", content: [item(line("One")), item(line("Two"), { type: "bulletList", content: [item(line("Three"))] })] };
    const [head, tail] = split([list], 10) ?? [];
    expect(head).toEqual({ type: "doc", content: [{ type: "bulletList", content: [item(line("One"))] }] });
    expect(tail?.content?.[0].content).toEqual([list.content[1]]);

    const inside = split([list], 17);
    expect(inside?.every((half) => canEditText(half))).toBe(true);
    expect(JSON.stringify(inside?.[1])).toContain("hree");
  });

  it("goes on with the numbers of a list", () => {
    const list = { type: "orderedList", attrs: { start: 3 }, content: [item(line("One")), item(line("Two")), item(line("Three"))] };
    const getStart = (position: number) => split([list], position)?.[1].content?.[0].attrs?.start;
    // Before "Two", in it, and behind it
    expect([10, 11, 13].map(getStart)).toEqual([4, 4, 5]);
  });

  it("does nothing without words on both sides", () => {
    expect(split([line("One")], 1)).toBeNull();
    expect(split([line("One"), line("")], 6)).toBeNull();
    expect(split([line("  "), line("Two")], 5)).toBeNull();
    expect(split([line("")], 1)).toBeNull();
  });
});
