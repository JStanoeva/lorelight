import { describe, expect, it } from "vitest";
import type { Json } from "../../../lib/database.types.ts";
import type { LoreDetails } from "../services/loreService.ts";
import { getWordsPrint, toLoreFormValues } from "./loreChanges.ts";
import { hasSameContent, openEntry } from "./loreDraft.ts";
import type { LoreDraft, LoreSession } from "./loreDraft.ts";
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
  project: { id: "p1", title: "The Long Road", is_public: true, updated_at: "2026-12-01T00:00:00Z" },
  folder: { id: "towers", name: "Towers" },
  appreciation_count: 0,
};

// What the browser gives back
const fromBrowser = (content: object): unknown => JSON.parse(JSON.stringify(content));

function keep(changes: Partial<LoreDraft>, savedEntry = entry) {
  const savedRows = getStoredRows(savedEntry);
  const savedValues = toLoreFormValues(savedEntry, savedRows);
  const start = { savedEntry, savedRows, rows: savedRows, values: savedValues, origins: {}, hidesTags: false };
  return fromBrowser({ ...start, hasReaderNames: true, sent: [], ...changes });
}

function keepSession({ start, ...changes }: Partial<Omit<LoreSession, "start">> & { start?: object }, savedEntry = entry) {
  const rows = getStoredRows(savedEntry);
  const known = toLoreFormValues(savedEntry, rows);
  const words = { rows, values: known, origins: {}, hidesTags: false, hasReaderNames: true, ...start };
  return fromBrowser({ start: words, known, print: getWordsPrint(savedEntry), sent: [], ...changes });
}

const NEWER = "2026-12-30T09:00:00.654321+00:00";
const TAGS = { id: "t", type: "tags" };
const written = [[detail("a", "41 m")], [TAGS]];
const newer = { ...entry, body: toBody([[detail("a", "39 m")]]), tags: [], updated_at: NEWER };
const values = toLoreFormValues(entry, getStoredRows(entry));
const getHiddenIds = (rows: StoredRow[]) => rows.flat().filter(isHiddenField).map(({ id }) => id);

describe("openEntry", () => {
  it("opens the entry as it's saved when nothing waits in the browser", () => {
    const unusable = [undefined, null, "words", [], {}, { savedEntry: {} }, keep({}, { ...entry, id: "other" })];
    // Without its fields it would look as if the writer had removed them all
    const content = Object(keep({}));
    unusable.push({ ...content, rows: undefined }, { ...content, savedEntry: { ...entry, tags: "bells" } });
    unusable.push({ ...content, savedEntry: { ...entry, project: undefined } });
    for (const draft of unusable) {
      const opening = openEntry(entry, { draft, session: draft });
      expect(opening).toMatchObject({ savedEntry: entry, isDraft: false, newerEntry: null, firstField: null });
      expect(opening.history).toMatchObject({ rows: getStoredRows(entry), values, beginning: getStoredRows(entry) });
      expect(opening.start.values).toEqual(values);
    }
  });

  it("begins an entry without fields with a text, which Cancel takes away again", () => {
    const empty = { ...entry, tags: [], body: null };
    expect(openEntry(empty).history.rows).toEqual([]);

    const { firstField, history } = openEntry(empty, { begin: true });
    expect(history).toMatchObject({ rows: [[firstField]], beginning: [] });
    expect(firstField?.type).toBe("text");
  });

  it("brings unsaved words back, over the version they were written on", () => {
    const opening = openEntry(entry, { draft: keep({ rows: written, values: { ...values, title: "The Bell" } }) });

    expect(opening).toMatchObject({ savedEntry: entry, isDraft: true, newerEntry: null });
    expect(opening.history.rows).toEqual(written);
    expect(opening.history.values.title).toBe("The Bell");
    // After a closed tab, Cancel goes back to what's saved
    expect(opening.history.beginning).toEqual(getStoredRows(entry));
    expect(opening.start.values.title).toBe(entry.title);
  });

  it("brings back words from before entries saved themselves", () => {
    const rows = getStoredRows(entry);
    const changed = { ...values, title: "The Bell", project_id: "p2", folder_id: "", is_public: false };
    const old = { openedEntry: entry, openedRows: rows, rows: written, values: changed, known: values, origins: {} };

    const opening = openEntry(entry, { draft: old });
    expect(opening).toMatchObject({ isDraft: true, hasReaderNames: true, history: { values: { ...values, title: "The Bell" } } });
    expect(opening.history.values).not.toHaveProperty("is_public");
    expect(opening.history.rows).toEqual(written);
  });

  it("brings back changed tags", () => {
    const opening = openEntry(entry, { draft: keep({ values: { ...values, tagsText: "bells, iron" } }) });
    expect(opening).toMatchObject({ isDraft: true, history: { values: { tagsText: "bells, iron" } } });
  });

  it("keeps the ids of a text from before there were fields", () => {
    const old = { ...entry, body: null, description: "It rings once." };
    const savedRows = getStoredRows(old);
    const opening = openEntry(old, { draft: keep({ savedRows, rows: savedRows.slice(0, 1) }, old) });
    expect(opening.savedRows).toEqual(savedRows);
  });

  it("follows a rename, which isn't newer words", () => {
    const renamed = { ...entry, title: "The Last Bell", updated_at: NEWER };
    const draft = keep({ rows: written, values: { ...values, category: "artifact" } });
    const opening = openEntry(renamed, { draft });

    expect(opening).toMatchObject({ newerEntry: null, savedEntry: renamed });
    expect(opening.history.values).toMatchObject({ title: "The Last Bell", category: "artifact" });
  });

  it("knows at once when other words were saved meanwhile", () => {
    const opening = openEntry(newer, { draft: keep({ rows: written }), session: keepSession({}) });

    expect(opening.newerEntry).toBe(newer);
    expect(opening.savedEntry).toMatchObject({ body: entry.body, updated_at: entry.updated_at });
    expect(opening.history.rows).toEqual(written);
    expect(opening.hasNewlyHidden).toBe(false);
  });

  it("asks when the words are from another tab that hasn't seen what this one has saved", () => {
    const savedHere = { print: getWordsPrint(newer), values: toLoreFormValues(newer, getStoredRows(newer)) };
    const session = keepSession({ print: savedHere.print, known: savedHere.values, sent: [savedHere] });
    const opening = openEntry(newer, { draft: keep({ rows: written }), session });
    expect(opening).toMatchObject({ isDraft: true, newerEntry: newer, isNewlyPublic: false });
  });

  it("asks before words get public that were written while only their writer could read them", () => {
    const hiddenProject = { ...entry, project: { ...entry.project, is_public: false } };
    for (const savedEntry of [{ ...entry, is_public: false }, hiddenProject]) {
      const draft = keep({ rows: written, hasReaderNames: false }, savedEntry);
      expect(openEntry(savedEntry, { draft })).toMatchObject({ newerEntry: null, isNewlyPublic: false });
      const opening = openEntry(entry, { draft });
      expect(opening).toMatchObject({ newerEntry: entry, isNewlyPublic: true });
      // Cancel goes back to words from that time, with the names from then
      expect(opening.start.hasReaderNames).toBe(false);
    }
    // Still not answered when the page was loaded again
    const unanswered = keep({ rows: written, hasReaderNames: false, hasReaders: false });
    expect(openEntry(entry, { draft: unanswered })).toMatchObject({ newerEntry: entry, isNewlyPublic: true });
    // Published here, and written on since
    expect(openEntry(entry, { draft: keep({ rows: written, hasReaderNames: false }) }).isNewlyPublic).toBe(false);
  });

  it("goes on over its own words whose answer got lost", () => {
    const longer = [...written, [detail("b", "New")]];
    const saved = { ...entry, title: "The Bell", body: toBody(written), updated_at: NEWER };
    const sent = [getWordsPrint(saved), "other"].map((print) => ({ print, values: { ...values, title: "The Bell" } }));
    const here = { rows: longer, values: { ...values, title: "The Bells" } };

    const opening = openEntry(saved, { draft: keep({ ...here, sent }) });
    expect(opening).toMatchObject({ newerEntry: null, savedEntry: saved, isDraft: true });
    expect(opening.history.values.title).toBe("The Bells");
    expect(opening.history.rows).toEqual(longer);
  });

  it("hides what was hidden somewhere else meanwhile, and everything made from it", () => {
    const whole = toBody([[detail("a", "40 m", { hidden: true })], [{ ...TAGS, hidden: true, tags: ["bells"] }]]);
    const hidden = { ...entry, body: toBody([]), whole: { body: whole }, tags: [], updated_at: NEWER };
    const rows = [[detail("a", "40 m"), detail("copy", "40 m")], [detail("c", "New")], [TAGS]];
    const opening = openEntry(hidden, { draft: keep({ rows, origins: { copy: "a" } }), session: keepSession({}) });

    expect(getHiddenIds(opening.history.rows)).toEqual(["a", "copy", "t"]);
    expect(getHiddenIds(opening.history.beginning)).toEqual(["a", "t"]);
    expect(opening).toMatchObject({ hasNewlyHidden: true, hidesTags: true });
  });

  it("leaves a new piece of an open field open, when only another piece of it is hidden", () => {
    const halves = [[detail("a", "40 m", { hidden: true })], [detail("half", "tall")]];
    const saved = { ...entry, body: toBody([halves[1]]), whole: { body: toBody(halves) }, tags: [] };
    const rows = [...halves, [detail("quarter", "and wide")], [detail("secret", "and old", { hidden: true })]];
    const origins = { half: "a", quarter: "half", secret: "a" };

    const opening = openEntry(saved, { draft: keep({ rows, origins }, saved) });
    expect(getHiddenIds(opening.history.rows)).toEqual(["a", "secret"]);
    // Another tab may not know yet that the first one is hidden
    const older = openEntry({ ...saved, updated_at: NEWER }, { draft: keep({ rows, origins }) });
    expect(getHiddenIds(older.history.rows)).toEqual(["a", "quarter", "secret"]);
  });

  it("hides a copy like the field it was made from, when neither was saved as open", () => {
    const secret = [[detail("a", "40 m", { hidden: true })]];
    const saved = { ...entry, body: toBody([]), whole: { body: toBody(secret) }, tags: [] };
    const copies = [[detail("copy", "40 m")], [detail("second", "40 m")]];
    const origins = { copy: "a", second: "copy" };

    for (const first of [[[detail("a", "40 m")]], secret]) {
      const opening = openEntry(saved, { draft: keep({ rows: [...first, ...copies], origins }, saved) });
      expect(getHiddenIds(opening.history.rows)).toEqual(["a", "copy", "second"]);
    }
    // Kept by a browser, where anything could stand
    const circle = keep({ rows: copies, origins: { copy: "second", second: "copy" } }, saved);
    expect(openEntry(saved, { draft: circle }).isDraft).toBe(true);
  });

  it("finds the empty fields again, which aren't saved, while the rest is as it was", () => {
    const [height, tags] = getStoredRows(entry);
    const rows = [height, [{ id: "new", type: "quote" }], tags];
    expect(openEntry(entry, { session: keepSession({ rows }) }).history.rows).toEqual(rows);
    expect(openEntry(entry, { session: keepSession({ rows }) })).toMatchObject({ isDraft: false, savedRows: [height, tags] });

    // Not over what somebody has written somewhere else
    expect(openEntry(newer, { session: keepSession({ rows }) }).history.rows).toEqual(getStoredRows(newer));
    const empty = { ...entry, tags: [], body: null };
    const text = [[{ id: "new", type: "text" }]];
    expect(openEntry(empty, { session: keepSession({ rows: text }, empty), begin: true }).history.rows).toEqual(text);
  });

  it("hides what's hidden in the saved entry, also when it was shown here and not saved", () => {
    const secret = [[detail("a", "40 m", { hidden: true })], [{ ...TAGS, hidden: true, tags: ["bells"] }]];
    const saved = { ...entry, body: toBody([]), whole: { body: toBody(secret) }, tags: [] };
    const rows = [[detail("a", "40 m")], [detail("c", "New")], [TAGS]];
    const opening = openEntry(saved, { draft: keep({ rows }, saved) });

    expect(getHiddenIds(opening.history.rows)).toEqual(["a", "t"]);
    expect(opening).toMatchObject({ isDraft: true, hasNewlyHidden: false, hidesTags: true });
    // Nothing else was changed
    expect(openEntry(saved, { draft: keep({ rows: [rows[0], rows[2]] }, saved) }).isDraft).toBe(false);
  });

  it("still knows that removed tags were hidden, and which field a copy came from", () => {
    const draft = keep({ rows: [[detail("copy", "40 m")]], origins: { copy: "a" }, hidesTags: true });
    const opening = openEntry(entry, { draft });
    expect(opening.hidesTags).toBe(true);
    expect(opening.history.origins).toEqual({ copy: "a" });
  });

  it("forgets words that were saved after all, whatever order the database gives their keys", () => {
    const body = { rows: [[{ value: "41 m", type: "detail", id: "a", label: "Height" }], [{ type: "tags", id: "t" }]], version: 1 };
    const saved = { ...entry, body, updated_at: NEWER };
    const opening = openEntry(saved, { draft: keep({ rows: written }) });
    expect(opening).toMatchObject({ isDraft: false, newerEntry: null, savedEntry: saved });
  });

  it("leaves out what it can't use", () => {
    const rows = [[detail("a", "41 m"), "words", { id: 7, type: "text" }], "row", []] as unknown as StoredRow[];
    const opening = openEntry(entry, { draft: keep({ rows, values: { title: 7, category: "artifact" } as never }) });
    expect(opening.history.rows).toEqual([[detail("a", "41 m")]]);
    expect(opening.history.values).toEqual({ ...values, category: "artifact" });
  });
});

describe("what Cancel goes back to", () => {
  const start = { rows: [[detail("first", "30 m")]], values: { ...values, title: "The First Bell" } };

  it("is the version from before Edit, however often the entry was saved since", () => {
    const opening = openEntry(entry, { session: keepSession({ start }) });

    expect(opening).toMatchObject({ isDraft: false, savedEntry: entry });
    expect(opening.history).toMatchObject({ rows: getStoredRows(entry), values, beginning: start.rows });
    expect(opening.start.values.title).toBe("The First Bell");

    const withDraft = openEntry(entry, { draft: keep({ rows: written }), session: keepSession({ start }) });
    expect(withDraft.history).toMatchObject({ rows: written, beginning: start.rows });
  });

  it("is what somebody has written somewhere else, once that's on the page", () => {
    const opening = openEntry(newer, { session: keepSession({ start }) });
    expect(opening).toMatchObject({ isDraft: false, newerEntry: null, savedEntry: newer });
    expect(opening.history.beginning).toEqual(getStoredRows(newer));
    expect(opening.start.values).toEqual(toLoreFormValues(newer, getStoredRows(newer)));
  });

  it("follows a new name and a new category from the sidebar", () => {
    const renamed = { ...entry, title: "The Last Bell", category: "artifact", updated_at: NEWER };
    const opening = openEntry(renamed, { session: keepSession({ start }) });
    expect(opening.start.values).toMatchObject({ title: "The Last Bell", category: "artifact" });

    // Not one that came from this page
    const sent = [{ print: "", values: { ...values, title: "The Last Bell" } }];
    expect(openEntry(renamed, { session: keepSession({ start, sent }) }).start.values.title).toBe("The First Bell");
  });

  it("stays hidden where the entry is hidden now, but not where a hidden copy was made of it", () => {
    const secret = [[detail("first", "30 m", { hidden: true })], [detail("copy", "20 m", { hidden: true }), detail("b", "20 m")]];
    const saved = { ...entry, tags: [], body: toBody([[detail("b", "20 m")]]), whole: { body: toBody(secret) } };
    const rows = [[detail("first", "30 m")], [detail("b", "20 m")], [detail("gone", "30 m")]];
    const origins = { copy: "b", gone: "first" };
    const opening = openEntry(saved, { session: keepSession({ start: { rows, origins } }, saved) });

    expect(getHiddenIds(opening.history.beginning)).toEqual(["first", "gone"]);
  });

  it("remembers which names stood in it", () => {
    const session = keepSession({ start: { ...start, hasReaderNames: false } });
    expect(openEntry(entry, { session })).toMatchObject({ hasReaderNames: true, start: { hasReaderNames: false } });
  });
});

describe("hasSameContent", () => {
  it("compares what would be saved", () => {
    const rows = getStoredRows(entry);
    const same = { values: { ...values, tagsText: " Bells,, " }, rows: [...rows, [{ id: "n", type: "text" }]] };
    expect(hasSameContent({ values, rows }, same)).toBe(true);
    expect(hasSameContent({ values, rows }, { values, rows: written })).toBe(false);
    expect(hasSameContent({ values, rows }, { values: { ...values, title: "" }, rows })).toBe(false);
    expect(hasSameContent({ values, rows }, { values, rows: [...rows].reverse() })).toBe(false);
  });
});
