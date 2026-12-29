import { describe, expect, it } from "vitest";
import { changeFields, createField, getStoredRows, getStoredTags, toSavedBody, toSavedRows } from "./storedFields.ts";
import type { StoredRow } from "./storedFields.ts";

function makeText(...lines: string[]) {
  return {
    type: "doc",
    content: lines.map((line) => ({ type: "paragraph", content: [{ type: "text", text: line }] })),
  };
}

// One of every kind, also the ones that can't be written on the page yet, and one from the future
const everyKind = [
  [{ id: "a", type: "text", content: makeText("The bell rings."), spacing: { line: "wide" }, textAlign: "center" }],
  [
    { id: "b", type: "detail", label: "Age", value: "412", cell: { width: 40, align: "middle" } },
    { id: "c", type: "number", label: "Bells", value: "13", hidden: true },
  ],
  [{ id: "d", type: "date", label: "Built", value: "3 May 1204", date: { year: 1204, month: 5, day: 3 } }],
  [{ id: "e", type: "highlight", tone: "teal", mark: "moon", content: makeText("Never at noon.") }],
  [{ id: "f", type: "spoiler", label: "Who rings it", content: makeText("Nobody.") }],
  [{ id: "g", type: "quote", value: "It counts us.", credit: "The keeper", tone: "rose" }],
  [{ id: "h", type: "image", url: "https://example.com/bell.png", alt: "A bell", caption: "", width: 45, side: "end" }],
  [{ id: "i", type: "table", content: { type: "doc", content: [{ type: "table", content: [] }] } }],
  [{ id: "j", type: "link", target: { kind: "lore", id: "7d0a" }, label: "The keeper" }],
  [{ id: "k", type: "divider", mark: "flare" }],
  [{ id: "l", type: "timeline", events: [{ year: 1, label: "" }], label: "Later" }],
  [{ id: "m", type: "tags" }],
];

function makeEntry(body: unknown, changes = {}) {
  return {
    description: "",
    tags: ["bells"],
    body: body as null,
    whole: null,
    updated_at: "2026-12-29T18:00:00.123456+00:00",
    ...changes,
  };
}

const getTypes = (rows: StoredRow[]) => rows.map((row) => row.map((field) => field.type).join("+"));

describe("an entry that's opened and saved without a change", () => {
  it("keeps every field exactly as it was, unknown ones too", () => {
    const entry = makeEntry({ version: 1, rows: everyKind, theme: "dusk" });
    const rows = getStoredRows(entry);

    expect(toSavedRows(rows, getStoredTags(entry, rows))).toEqual(everyKind);
    expect(toSavedBody(entry, toSavedRows(rows, entry.tags), false)).toEqual({
      version: 1,
      rows: everyKind,
      theme: "dusk",
      whole: entry.updated_at,
    });
  });

  it("opens the version with the hidden fields when there is one", () => {
    const whole = { body: { version: 1, rows: everyKind } as unknown as null };
    const entry = makeEntry({ version: 1, rows: [] }, { whole });

    expect(getStoredRows(entry)).toEqual(everyKind);
  });
});

describe("getStoredRows", () => {
  it("turns a description from before there were fields into a text, one paragraph for each line", () => {
    const entry = makeEntry(null, { description: "First line.\n\nLast line." });
    const [[text], [tags]] = getStoredRows(entry);

    expect(text.type).toBe("text");
    expect(text.content).toEqual({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "First line." }] },
        { type: "paragraph" },
        { type: "paragraph", content: [{ type: "text", text: "Last line." }] },
      ],
    });
    expect(tags.type).toBe("tags");
  });

  it("shows tags that have no field yet, and nothing for an empty entry", () => {
    expect(getTypes(getStoredRows(makeEntry({ rows: [] })))).toEqual(["tags"]);
    expect(getStoredRows(makeEntry(null, { tags: [] }))).toEqual([]);
  });

  it("gives every field an id of its own", () => {
    const rows = getStoredRows(makeEntry({ rows: [[{ id: "a", type: "divider" }], [{ id: "a", type: "divider" }], [{}]] }));
    const ids = rows.flat().map((field) => field.id);

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain("");
  });

  it("reads broken JSON as no fields", () => {
    for (const body of [5, "text", [], { rows: 7 }, { rows: [null, 3, []] }]) {
      expect(getStoredRows(makeEntry(body, { tags: [] }))).toEqual([]);
    }
  });
});

describe("changeFields", () => {
  const rows = [[createField("text")], [createField("tags")]];

  it("adds a field at the end, but before the tags", () => {
    expect(getTypes(changeFields(rows, { type: "add", field: createField("quote") }))).toEqual(["text", "quote", "tags"]);
    expect(getTypes(changeFields([], { type: "add", field: createField("quote") }))).toEqual(["quote"]);
  });

  it("changes one field and leaves the others the same objects", () => {
    const after = changeFields(rows, { type: "change", id: rows[0][0].id, changes: { tone: "rose" } });

    expect(after[0][0]).toEqual({ ...rows[0][0], tone: "rose" });
    expect(after[1]).toBe(rows[1]);
  });

  it("removes a field, and its row when it was alone", () => {
    const [age, home, note] = ["detail", "detail", "text"].map((type) => createField(type));
    const pair = [[age, home], [note]];

    expect(changeFields(pair, { type: "remove", id: age.id })).toEqual([[home], [note]]);
    expect(changeFields(pair, { type: "remove", id: note.id })).toEqual([[age, home]]);
  });
});

describe("toSavedRows", () => {
  const save = (type: string, values = {}, tags: string[] = []) => toSavedRows([[createField(type, values)]], tags);

  it("leaves out fields that nothing was written into", () => {
    const blankText = { type: "doc", content: [{ type: "paragraph" }, makeText(" ").content[0]] };

    expect(save("text")).toEqual([]);
    expect(save("highlight", { content: blankText })).toEqual([]);
    expect(save("spoiler", { label: " ", content: blankText })).toEqual([]);
    expect(save("quote", { value: "" })).toEqual([]);
    expect(save("detail")).toEqual([]);
    expect(save("image", { caption: "" })).toEqual([]);
    expect(save("tags")).toEqual([]);
  });

  it("keeps a detail that only has a name, a divider and whatever a text holds that isn't words", () => {
    expect(save("detail", { label: "Age" })).toHaveLength(1);
    expect(save("divider")).toHaveLength(1);
    expect(save("text", { content: { type: "doc", content: [{ type: "map" }] } })).toHaveLength(1);
  });

  it("cleans the words the way the database wants them", () => {
    const [[detail]] = save("detail", { label: " Age ", value: "Cafe\u0301\u0000" });
    const [[text]] = save("text", { content: makeText("a\uD83E", "") });

    expect(detail).toMatchObject({ label: "Age", value: "Caf\u00E9" });
    expect(text.content).toEqual({
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "a" }] }, { type: "paragraph", content: [] }],
    });
  });

  it("completes the address of a pasted link, and leaves every other one alone", () => {
    const linkTo = (href: string) => ({
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "bell", marks: [{ type: "link", attrs: { href } }] }] }],
    });
    const save = (href: string) => toSavedRows([[{ id: "t", type: "text", content: linkTo(href) }]], [])[0][0].content;

    expect(save("example.com/bell")).toEqual(linkTo("https://example.com/bell"));
    expect(save("http://example.com/bell")).toEqual(linkTo("http://example.com/bell"));
    expect(save("mailto:bell@example.com")).toEqual(linkTo("mailto:bell@example.com"));
  });

  it("writes hidden tags into their field, and public ones never", () => {
    expect(save("tags", { hidden: true }, ["bells"])[0][0]).toMatchObject({ hidden: true, tags: ["bells"] });
    expect(save("tags", { tags: ["old"] }, ["bells"])[0][0]).not.toHaveProperty("tags");
  });
});

describe("toSavedBody", () => {
  it("adds and removes the mark of a cover that was taken away", () => {
    expect(toSavedBody(makeEntry({ rows: [] }), [], true)).toMatchObject({ cover: "none" });
    expect(toSavedBody(makeEntry({ rows: [], cover: "none" }), [], false)).not.toHaveProperty("cover");
  });
});
