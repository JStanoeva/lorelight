import { describe, expect, it } from "vitest";
import { readRichText } from "./richText.ts";

const item = { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "The gate" }] }] };

function readStart(attrs: object) {
  const [list] = readRichText({ type: "doc", content: [{ type: "orderedList", attrs, content: [item] }] });
  return list.type === "list" ? list.start : null;
}

describe("readRichText", () => {
  it("keeps the number a list begins with, but no nonsense", () => {
    expect(readStart({ start: 3 })).toBe(3);
    expect(readStart({})).toBeUndefined();
    expect(readStart({ start: "3; color: red" })).toBeUndefined();
  });
});
