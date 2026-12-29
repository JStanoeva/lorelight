import { describe, expect, it } from "vitest";
import type { Json } from "../../../lib/database.types.ts";
import { getEntryRows, getLinkedIds } from "./loreBody.ts";

const BELLS = "00000000-0000-4000-8000-0000000000aa";
const TRAITOR = "00000000-0000-4000-8000-0000000000bb";

const words = (text: string, ...marks: Json[]) => ({ type: "text", text, marks });
const paragraph = (...content: Json[]) => ({ type: "paragraph", content });
const text = (...content: Json[]) => ({ type: "text", content: { type: "doc", content } });
const mention = (id: string, label = "A name", kind = "lore") => ({ type: "mention", attrs: { kind, id, label } });
const entry = (rows: Json, tags: string[] = []) => ({ description: "", tags, body: { version: 1, rows } });
const readOne = (field: Json, tags?: string[]) => getEntryRows(entry([[field]], tags))[0]?.[0] ?? null;

describe("getEntryRows, for an entry from before there were fields", () => {
  it("shows its text, one paragraph per line, then its tags", () => {
    const rows = getEntryRows({ description: "One.\n\nTwo.", tags: ["river"], body: null });

    expect(rows).toMatchObject([
      [
        {
          type: "text",
          blocks: [
            { type: "paragraph", runs: [{ type: "words", text: "One." }] },
            { type: "paragraph", runs: [] },
            { type: "paragraph", runs: [{ type: "words", text: "Two." }] },
          ],
        },
      ],
      [{ type: "tags", tags: ["river"] }],
    ]);
  });

  it("shows nothing where there's nothing", () => {
    expect(getEntryRows({ description: " \n", tags: [], body: null })).toEqual([]);
  });
});

describe("getEntryRows, for an entry built from fields", () => {
  it("keeps the rows and what stands beside each other", () => {
    const rows = getEntryRows(
      entry([
        [
          { type: "detail", label: "Age", value: "27", cell: { width: 30, align: "middle" } },
          { type: "number", label: "Height", value: "-12.50" },
        ],
        [{ type: "divider" }],
      ]),
    );

    expect(rows).toMatchObject([
      [
        { type: "detail", label: "Age", value: "27", share: 30, rowAlign: "middle" },
        { type: "detail", label: "Height", value: "-12.50" },
      ],
      [{ type: "divider", tone: "gold", symbol: "diamond" }],
    ]);
  });

  it("reads headings, lists, breaks and formatting", () => {
    const field = readOne(
      text(
        { type: "heading", attrs: { level: 3 }, content: [words("Early years")] },
        paragraph(
          words("Iria", { type: "bold" }, { type: "color", attrs: { name: "rose" } }),
          { type: "hardBreak" },
          words("sings", { type: "italic" }, { type: "underline" }, { type: "strike" }),
        ),
        { type: "orderedList", content: [{ type: "listItem", content: [paragraph(words("First"))] }] },
      ),
    );

    expect(field).toMatchObject({
      type: "text",
      blocks: [
        { type: "heading", size: 3, runs: [{ text: "Early years" }] },
        {
          type: "paragraph",
          runs: [
            { text: "Iria", isBold: true, tone: "rose" },
            { type: "break" },
            { text: "sings", isItalic: true, isUnderlined: true, isStruck: true },
          ],
        },
        { type: "list", isNumbered: true, items: [[{ type: "paragraph", runs: [{ text: "First" }] }]] },
      ],
    });
  });

  it("makes one link of neighbouring words with the same address", () => {
    const link = { type: "link", attrs: { href: "https://example.com/map" } };
    const field = readOne(text(paragraph(words("the "), words("old ", link), words("map", link, { type: "bold" }))));

    expect(field).toMatchObject({
      blocks: [
        {
          runs: [
            { type: "words", text: "the " },
            { type: "link", href: "https://example.com/map", parts: [{ text: "old " }, { text: "map", isBold: true }] },
          ],
        },
      ],
    });
  });

  it("hides a field for anything but false, like the database", () => {
    const detail = { type: "detail", label: "Name", value: "Orrin" };
    for (const hidden of [true, "yes", 1, 0, null, {}]) {
      expect(readOne({ ...detail, hidden })).toMatchObject({ isHidden: true });
    }
    expect(readOne({ ...detail, hidden: false })).toMatchObject({ isHidden: false });
    expect(readOne(detail)).toMatchObject({ isHidden: false });
  });

  it("shows the entry's tags, or the field's own while they're hidden", () => {
    expect(readOne({ type: "tags" }, ["river", "bells"])).toMatchObject({ tags: ["river", "bells"] });
    expect(readOne({ type: "tags", hidden: true, tags: ["secret"] })).toMatchObject({ tags: ["secret"] });
    expect(readOne({ type: "tags" })).toBeNull();
  });

  it("ignores tags that a field everyone sees brings along", () => {
    expect(readOne({ type: "tags", tags: ["never checked"] }, ["river"])).toMatchObject({ tags: ["river"] });
    expect(readOne({ type: "tags", tags: ["never checked"] })).toBeNull();
  });

  it("shows a date, or its words when the calendar isn't known", () => {
    const date = { calendar: "gregorian", year: 476, month: 9, day: 4 };
    expect(readOne({ type: "date", label: "Born", value: "4 September 476", date })).toMatchObject({
      value: "4 September 476",
      dateTime: "0476-09-04",
    });
    expect(readOne({ type: "date", label: "Born", value: "Third Frost", date: { calendar: "frost" } })).toMatchObject({
      value: "Third Frost",
    });
    expect(readOne({ type: "date", label: "Born", value: "Long ago", date: { ...date, day: 31 } })).toMatchObject({
      value: "Long ago",
    });
    expect(readOne({ type: "date", label: "Born", date })).toBeNull();
  });

  it("leaves out fields without content", () => {
    const empty: Json[] = [
      text(),
      text(paragraph(), paragraph(words("  "))),
      { type: "detail", label: "Home", value: "" },
      { type: "quote", value: "", credit: " " },
      { type: "spoiler", label: "", content: { type: "doc", content: [] } },
      { type: "link", target: { kind: "lore", id: "7" } },
      { type: "table", content: { type: "doc", content: [{ type: "table", content: [] }] } },
    ];
    expect(getEntryRows(entry(empty.map((field) => [field])))).toEqual([]);
  });
});

describe("getEntryRows, for fields that something else has written", () => {
  it("skips what it can't read and shows the rest", () => {
    const rows: Json = [
      null,
      "text",
      7,
      [null, "words", 7, [], {}],
      [{ type: "a kind from next year", value: "?" }],
      [{ type: "text" }],
      [{ type: "text", content: "<script>alert(1)</script>" }],
      [{ type: "table", content: { content: [{ type: "table", content: [null, { type: "tableRow", content: 7 }] }] } }],
      [{ type: "detail", label: { deep: 1 }, value: "still here" }],
    ];

    expect(getEntryRows(entry(rows))).toMatchObject([[{ type: "detail", label: "", value: "still here" }]]);
    for (const body of [7, "text", [], {}, { rows: {} }, { rows: null }]) {
      expect(getEntryRows({ description: "Not this", tags: ["nor this"], body })).toEqual([]);
    }
  });

  it("keeps code as plain words, and unsafe links as words without a link", () => {
    const script = "<script>alert(1)</script>";
    const link = (href: string) => ({ type: "link", attrs: { href } });
    const field = readOne(
      text(
        { type: "script", content: [words(script)] },
        { type: "iframe", attrs: { src: "https://example.com" } },
        paragraph(words(script), words("a", link("javascript:alert(1)")), words("b", link("data:text/html,x"))),
      ),
    );

    expect(field).toMatchObject({ blocks: [{ runs: [{ text: script }, { text: "a" }, { text: "b" }] }] });
    expect(JSON.stringify(field)).not.toContain("href");

    // On our own page the browser would take this one for an address of ours
    const halfLink = readOne(text(paragraph(words("map", link("https:/example.com/map")))));
    expect(halfLink).toMatchObject({ blocks: [{ runs: [{ type: "link", href: "https://example.com/map" }] }] });
  });

  it("shows only pictures from the web", () => {
    expect(readOne({ type: "image", url: "https://example.com/a.webp" })).toMatchObject({ width: 100, place: "start" });
    for (const url of ["javascript:alert(1)", "data:image/svg+xml,<svg onload=alert(1)>", "/covers/a.webp", "", null]) {
      expect(readOne({ type: "image", url })).toBeNull();
    }
  });

  it("keeps sizes and colours to what the page knows", () => {
    expect(readOne({ type: "image", url: "https://example.com/a.webp", width: 9999, side: "top" })).toMatchObject({
      width: 100,
      side: undefined,
    });
    expect(
      readOne({ type: "quote", value: "Ring it.", tone: "red;background:url(x)", textAlign: "justify" }),
    ).toMatchObject({ tone: "gold", textAlign: undefined });
    expect(readOne({ type: "divider", tone: "teal", mark: "constructor" })).toMatchObject({
      tone: "teal",
      symbol: "diamond",
    });
    expect(readOne(text({ type: "heading", attrs: { level: 99 }, content: [words("Big")] }))).toMatchObject({
      blocks: [{ size: 3 }],
    });
  });

  it("stops at lists that lie far too deep", () => {
    let list: Json = paragraph(words("bottom"));
    for (let level = 0; level < 2000; level += 1) {
      list = { type: "bulletList", content: [{ type: "listItem", content: [paragraph(words("pebble")), list] }] };
    }

    const shown = JSON.stringify(readOne(text(list)));
    expect(shown.match(/pebble/g)).toHaveLength(10);
    expect(shown).not.toContain("bottom");
  });
});

describe("getLinkedIds", () => {
  it("finds links and mentions everywhere, each once", () => {
    const cell = { type: "tableCell", content: [paragraph(mention(TRAITOR))] };
    const rows = getEntryRows(
      entry([
        [text({ type: "bulletList", content: [{ type: "listItem", content: [paragraph(mention(BELLS))] }] })],
        [{ type: "link", target: { kind: "lore", id: BELLS.toUpperCase() } }],
        [{ type: "table", content: { content: [{ type: "table", content: [{ type: "tableRow", content: [cell] }] }] } }],
      ]),
    );

    expect(getLinkedIds(rows)).toEqual([BELLS, TRAITOR]);
  });

  it("leaves out broken ids and other kinds of things", () => {
    const rows = getEntryRows(
      entry([
        [text(paragraph(mention("7"), mention("x) or (1=1"), mention(BELLS, "The old map", "map")))],
        [{ type: "link", label: "The old map", target: { kind: "map", id: BELLS } }],
      ]),
    );

    expect(getLinkedIds(rows)).toEqual([]);
    expect(rows).toMatchObject([
      [{ blocks: [{ runs: [{ loreId: null }, { loreId: null }, { loreId: null, label: "The old map" }] }] }],
      [{ type: "link", loreId: null, label: "The old map" }],
    ]);
  });
});
