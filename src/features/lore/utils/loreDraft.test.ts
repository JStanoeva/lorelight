import { describe, expect, it } from "vitest";
import type { Json } from "../../../lib/database.types.ts";
import type { LoreDetails } from "../services/loreService.ts";
import { toLoreFormValues } from "./loreChanges.ts";
import { openEntry } from "./loreDraft.ts";
import type { LoreDraft } from "./loreDraft.ts";
import { getStoredRows, isHiddenField } from "./storedFields.ts";
import type { StoredField, StoredRow } from "./storedFields.ts";

const detail = (id: string, value: string, others = {}): StoredField => ({ id, type: "detail", label: "Height", value, ...others });
const toBody = (rows: StoredRow[]) => ({ version: 1, rows }) as NonNullable<Json>;

const entry: LoreDetails = {
  id: "bell",
  author_id: "u1",
  project_id: "p1",
  folder_id: "towers",
  title: "The Thirteenth Bell",
  category: "location",
  excerpt: "",
  description: "",
  tags: ["bells"],
  image_url: null,
  hides_cover: false,
  is_public: true,
  created_at: "2026-12-01T00:00:00+00:00",
  updated_at: "2026-12-29T18:00:00.123456+00:00",
  body: toBody([[detail("a", "40 m")], [{ id: "t", type: "tags" }]]),
  whole: null,
  author: { id: "u1", username: "keeper", display_name: "The Keeper" },
  project: { id: "p1", title: "The Long Road", is_public: true },
  folder: { id: "towers", name: "Towers" },
  appreciation_count: 0,
};

// What the browser gives back
function keep(changes: Partial<LoreDraft>, openedEntry = entry): unknown {
  const openedRows = getStoredRows(openedEntry);
  const values = toLoreFormValues(openedEntry, openedRows);
  const start: LoreDraft = { openedEntry, openedRows, rows: openedRows, values, known: values, origins: {}, hidesTags: false };
  const draft = { ...start, ...changes };
  return JSON.parse(JSON.stringify(draft));
}

const NEWER = "2026-12-30T09:00:00.654321+00:00";
const written = [[detail("a", "41 m")], [{ id: "t", type: "tags" }]];
const values = toLoreFormValues(entry, getStoredRows(entry));
const getHiddenIds = (rows: StoredRow[]) => rows.flat().filter(isHiddenField).map(({ id }) => id);

describe("openEntry", () => {
  it("opens the entry as it's saved when nothing waits in the browser", () => {
    const unusable = [undefined, null, "words", [], {}, { openedEntry: {} }, keep({}, { ...entry, id: "other" })];
    // Without its fields it would look as if the writer had removed them all
    const content = Object(keep({}));
    unusable.push({ ...content, rows: undefined }, { ...content, openedEntry: { ...entry, tags: "bells" } });
    unusable.push({ ...content, openedEntry: { ...entry, project: undefined } });
    for (const content of unusable) {
      const opening = openEntry(entry, content, false);
      expect(opening).toMatchObject({ openedEntry: entry, values, isDraft: false, newerEntry: null, firstField: null });
      expect(opening.history.rows).toEqual(getStoredRows(entry));
    }
  });

  it("begins an entry without fields with a text", () => {
    const empty = { ...entry, tags: [], body: null };
    expect(openEntry(empty, undefined, false).history.rows).toEqual([]);

    const { firstField, history } = openEntry(empty, undefined, true);
    expect(history.rows).toEqual([[firstField]]);
    expect(firstField?.type).toBe("text");
  });

  it("brings unsaved words back, over the version they were written on", () => {
    const opening = openEntry(entry, keep({ rows: written, values: { ...values, title: "The Bell" } }), false);

    expect(opening).toMatchObject({ openedEntry: entry, isDraft: true, newerEntry: null });
    expect(opening.history.rows).toEqual(written);
    expect(opening.values.title).toBe("The Bell");
  });

  it("brings back changed tags", () => {
    const opening = openEntry(entry, keep({ values: { ...values, tagsText: "bells, iron" } }), false);
    expect(opening).toMatchObject({ isDraft: true, values: { tagsText: "bells, iron" } });
  });

  it("keeps the ids of a text from before there were fields", () => {
    const old = { ...entry, body: null, description: "It rings once." };
    const openedRows = getStoredRows(old);
    const opening = openEntry(old, keep({ openedRows, rows: openedRows.slice(0, 1) }, old), false);
    expect(opening.openedRows).toEqual(openedRows);
  });

  it("follows a rename and a move, which aren't newer words", () => {
    const moved = { ...entry, title: "The Last Bell", folder_id: "ruins", updated_at: NEWER };
    const opening = openEntry(moved, keep({ rows: written, values: { ...values, category: "artifact" } }), false);

    expect(opening.newerEntry).toBeNull();
    expect(opening.openedEntry.updated_at).toBe(entry.updated_at);
    expect(opening.values).toMatchObject({ title: "The Last Bell", folder_id: "ruins", category: "artifact" });
  });

  it("brings back a title and a folder that were chosen after a rename and a move", () => {
    const moved = { ...entry, title: "The Last Bell", folder_id: "ruins", updated_at: NEWER };
    const known = toLoreFormValues(moved, getStoredRows(entry));
    const content = keep({ known, values: { ...known, title: "The First Bell", folder_id: "bridges" } });
    expect(openEntry(moved, content, false).values).toMatchObject({ title: "The First Bell", folder_id: "bridges" });
  });

  it("follows a move that was taken back, instead of repeating it", () => {
    const known = { ...values, project_id: "p2", folder_id: "" };
    const opening = openEntry(entry, keep({ rows: written, known, values: known }), false);
    expect(opening.values).toMatchObject({ project_id: "p1", folder_id: "towers" });
  });

  it("knows at once when other words were saved meanwhile", () => {
    const newer = { ...entry, body: toBody([[detail("a", "39 m")]]), tags: [], updated_at: NEWER };
    const opening = openEntry(newer, keep({ rows: written }), false);

    expect(opening.newerEntry).toBe(newer);
    expect(opening.openedEntry.updated_at).toBe(entry.updated_at);
    expect(opening.history.rows).toEqual(written);
    expect(opening.hasNewlyHidden).toBe(false);
  });

  it("hides what was hidden somewhere else meanwhile, and everything made from it", () => {
    const whole = toBody([[detail("a", "40 m", { hidden: true })], [{ id: "t", type: "tags", hidden: true, tags: ["bells"] }]]);
    const newer = { ...entry, body: toBody([]), whole: { body: whole }, tags: [], updated_at: NEWER };
    const rows = [[detail("a", "40 m"), detail("copy", "40 m")], [detail("c", "New")], [{ id: "t", type: "tags" }]];
    const opening = openEntry(newer, keep({ rows, origins: { copy: "a" } }), false);

    expect(getHiddenIds(opening.history.rows)).toEqual(["a", "copy", "t"]);
    expect(opening).toMatchObject({ hasNewlyHidden: true, hidesTags: true });
  });

  it("hides what's hidden in the saved entry, also when it was shown here and not saved", () => {
    const secret = [[detail("a", "40 m", { hidden: true })], [{ id: "t", type: "tags", hidden: true, tags: ["bells"] }]];
    const saved = { ...entry, body: toBody([]), whole: { body: toBody(secret) }, tags: [] };
    const rows = [[detail("a", "40 m")], [detail("c", "New")], [{ id: "t", type: "tags" }]];
    const opening = openEntry(saved, keep({ rows }, saved), false);

    expect(getHiddenIds(opening.history.rows)).toEqual(["a", "t"]);
    expect(opening).toMatchObject({ isDraft: true, hasNewlyHidden: false, hidesTags: true });
    // Nothing else was changed
    expect(openEntry(saved, keep({ rows: [rows[0], rows[2]] }, saved), false).isDraft).toBe(false);
  });

  it("still knows that removed tags were hidden, and which field a copy came from", () => {
    const opening = openEntry(entry, keep({ rows: [[detail("copy", "40 m")]], origins: { copy: "a" }, hidesTags: true }), false);
    expect(opening.hidesTags).toBe(true);
    expect(opening.history.origins).toEqual({ copy: "a" });
  });

  it("forgets words that were saved after all, whatever order the database gives their keys", () => {
    const body = { rows: [[{ value: "41 m", type: "detail", id: "a", label: "Height" }], [{ type: "tags", id: "t" }]], version: 1 };
    const opening = openEntry({ ...entry, body, updated_at: NEWER }, keep({ rows: written }), false);
    expect(opening).toMatchObject({ isDraft: false, newerEntry: null });
    expect(opening.openedEntry.updated_at).toBe(NEWER);
  });

  it("never makes an entry public, but keeps it private when that was chosen", () => {
    const content = keep({ rows: written });
    expect(openEntry(entry, content, false).values.is_public).toBe(true);
    expect(openEntry({ ...entry, is_public: false }, content, false).values.is_public).toBe(false);

    const secret = { ...entry, is_public: false };
    const shown = keep({ rows: written, values: { ...values, is_public: true } }, secret);
    expect(openEntry(secret, shown, false).values.is_public).toBe(false);
    expect(openEntry(entry, keep({ values: { ...values, is_public: false } }), false)).toMatchObject({
      isDraft: true,
      values: { is_public: false },
    });
  });

  it("leaves out what it can't use", () => {
    const rows = [[detail("a", "41 m"), "words", { id: 7, type: "text" }], "row", []] as unknown as StoredRow[];
    const opening = openEntry(entry, keep({ rows, values: { title: 7, category: "artifact" } as never }), false);
    expect(opening.history.rows).toEqual([[detail("a", "41 m")]]);
    expect(opening.values).toEqual({ ...values, category: "artifact" });
  });
});
