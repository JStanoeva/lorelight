import { describe, expect, it } from "vitest";
import { canEditText, isAllowedAddress } from "./textEditor.ts";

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
