import { describe, expect, it } from "vitest";
import { TextSelection } from "@tiptap/pm/state";
import { getSchema } from "@tiptap/react";
import { canEditText, isAllowedAddress, splitAtCursor, TEXT_EXTENSIONS } from "./textEditor.ts";

const paragraph = { type: "paragraph", content: [{ type: "text", text: "It rings." }] };

describe("canEditText", () => {
  it("is true for a new text and for everything the editor can write", () => {
    const bold = { type: "text", text: "once", marks: [{ type: "bold" }] };
    const list = { type: "bulletList", content: [{ type: "listItem", content: [paragraph] }] };

    expect(canEditText(undefined)).toBe(true);
    expect(canEditText({ type: "doc", content: [paragraph, { type: "paragraph", content: [bold] }, list] })).toBe(true);
  });

  it("doesn't mind empty lists of words, or formats in another order", () => {
    const marks = [{ type: "strike" }, { type: "italic" }, { type: "bold" }];
    const words = { type: "text", text: "once", marks };

    expect(canEditText({ type: "doc", content: [{ type: "paragraph", content: [] }] })).toBe(true);
    expect(canEditText({ type: "doc", content: [{ type: "paragraph", attrs: {}, content: [words] }] })).toBe(true);
  });

  it("is false for anything it would lose", () => {
    const mention = { type: "mention", attrs: { id: "7d0a", label: "Iria" } };
    const colour = { type: "text", text: "red", marks: [{ type: "ink", attrs: { tone: "rose" } }] };

    expect(canEditText({ type: "doc", content: [{ type: "paragraph", content: [mention] }] })).toBe(false);
    expect(canEditText({ type: "doc", content: [{ type: "paragraph", content: [colour] }] })).toBe(false);
    expect(canEditText({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "" }] }] })).toBe(false);
    expect(canEditText({ type: "doc", content: [{ ...paragraph, attrs: { textAlign: "center" } }] })).toBe(false);
    expect(canEditText("It rings.")).toBe(false);
  });
});

describe("isAllowedAddress", () => {
  it("takes web addresses, with or without their protocol", () => {
    expect(isAllowedAddress("https://example.com/bell")).toBe(true);
    expect(isAllowedAddress("example.com/bell")).toBe(true);
  });

  it("refuses everything else", () => {
    for (const address of ["javascript:alert(1)", "data:text/html,a", "//example.com", "/lore/1", "", "a b.c"]) {
      expect(isAllowedAddress(address)).toBe(false);
    }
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
