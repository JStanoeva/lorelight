import { describe, expect, it } from "vitest";
import type { Json } from "../../../lib/database.types.ts";
import { getBodyWords } from "./bodyWords.ts";

const words = (text: string) => ({ type: "text", text });
const paragraph = (...content: Json[]) => ({ type: "paragraph", content });
const doc = (...content: Json[]) => ({ type: "doc", content });
const wordsOf = (...fields: Json[]) => getBodyWords({ version: 1, rows: fields.map((field) => [field]) });

// The expected words come from the database function, run with the same fields
describe("getBodyWords", () => {
  it("puts an empty line between fields, and a new line between paragraphs", () => {
    const text = {
      type: "text",
      content: doc(
        { type: "heading", attrs: { level: 2 }, content: [words("Early years")] },
        paragraph(
          words("Iria "),
          { ...words("Vale"), marks: [{ type: "link", attrs: { href: "https://example.com" } }] },
          { type: "hardBreak" },
          words("asked "),
          { type: "mention", attrs: { kind: "lore", id: "x", label: "The ferryman" } },
        ),
        { type: "bulletList", content: [{ type: "listItem", content: [paragraph(words("One"))] }] },
      ),
    };

    expect(wordsOf(text, { type: "detail", label: "Age", value: "Nineteen" })).toBe(
      "Early years\nIria Vale\nasked The ferryman\nOne\n\nAge: Nineteen",
    );
  });

  it("counts names, sources, captions and picture descriptions", () => {
    expect(wordsOf({ type: "quote", value: "Ring it.\nTwice.", credit: "The abbess" })).toBe(
      "Ring it.\nTwice.\nThe abbess",
    );
    expect(wordsOf({ type: "image", url: "https://example.com/a.webp", caption: "The bells", alt: "Three" })).toBe(
      "The bells\nThree",
    );
    expect(wordsOf({ type: "spoiler", label: "The end", content: doc(paragraph(words("He did."))) })).toBe(
      "The end\nHe did.",
    );
  });

  it("counts every cell, empty ones as a line", () => {
    const cell = (...content: Json[]) => ({ type: "tableCell", content: [paragraph(...content)] });
    const row = (...cells: Json[]) => ({ type: "tableRow", content: cells });
    const rows = [row(cell(words("Bell")), cell(words("Keeper"))), row(cell(), cell(words("龍の鐘")))];

    expect(wordsOf({ type: "table", content: doc({ type: "table", content: rows }) })).toBe("Bell\nKeeper\n\n龍の鐘");
  });

  it("leaves out a detail without a value, and what has no words", () => {
    expect(wordsOf({ type: "detail", label: "Home" }, { type: "divider" }, { type: "tags" }, null, "words")).toBe("");
    expect(wordsOf({ type: "detail", label: "", value: "alone" })).toBe("alone");
  });

  it("counts a kind it doesn't know, like the database", () => {
    expect(wordsOf({ type: "spell", label: "Fire", value: "hot" })).toBe("Fire: hot");
  });

  it("doesn't break on a kind that isn't even a word", () => {
    // String() of this object throws
    for (const type of [{ toString: 1 }, ["detail"], null, 7]) {
      expect(wordsOf({ type, label: "Fire", value: "hot" })).toBe("Fire: hot");
    }
  });

  it("doesn't break on JSON that lies very deep", () => {
    let list: Json = paragraph(words("bottom"));
    for (let level = 0; level < 20000; level += 1) {
      list = { type: "bulletList", content: [list] };
    }
    expect(wordsOf({ type: "text", content: doc(list) })).toBe("bottom");
  });

  it("is empty without a body", () => {
    expect(getBodyWords(null)).toBe("");
    expect(getBodyWords({ rows: "none" })).toBe("");
  });
});
