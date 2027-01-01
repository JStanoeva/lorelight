import { describe, expect, it } from "vitest";
import type { Json } from "../../../lib/database.types.ts";
import type { LoreDetails } from "../services/loreService.ts";
import { withKeys } from "./arrangeFields.ts";
import {
  followEntry,
  getFollowedValues,
  getLoreChanges,
  getSaveableWork,
  getWordsPrint,
  overrideEntry,
  toLoreFormValues,
  withSavedChanges,
} from "./loreChanges.ts";
import type { LoreWork, NameRule } from "./loreChanges.ts";
import { createField, getStoredRows } from "./storedFields.ts";
import type { StoredRow } from "./storedFields.ts";

const entry: LoreDetails = {
  id: "bell",
  author_id: "u1",
  project_id: "p1",
  folder_id: "towers",
  title: "The Thirteenth Bell",
  category: "location",
  excerpt: "It rings once.",
  description: "It rings once.",
  tags: ["bells"],
  image_url: null,
  hides_cover: false,
  is_public: false,
  created_at: "2026-12-01T00:00:00+00:00",
  updated_at: "2026-12-29T18:00:00.123456+00:00",
  body: null,
  whole: null,
  author: { id: "u1", username: "keeper", display_name: "The Keeper" },
  project: { id: "p1", title: "The Long Road", is_public: false, updated_at: "2026-12-01T00:00:00Z" },
  folder: { id: "towers", name: "Towers" },
  appreciation_count: 0,
};
const openedRows = getStoredRows(entry);
const values = toLoreFormValues(entry, openedRows);
const versions = { savedEntry: entry, savedRows: openedRows };
const PRIVATE = { linkedLore: new Map(), wasPublic: false, willBePublic: false };

function getChanges(newValues = values, rows = openedRows, newVersions = versions, names: NameRule = PRIVATE) {
  return getLoreChanges({ values: newValues, rows, ...newVersions }, names);
}

describe("getLoreChanges", () => {
  it("is empty when nothing was changed, so old entries stay as they are", () => {
    expect(getChanges(values)).toEqual({});
    expect(getChanges({ ...values, title: ` ${values.title} ` })).toEqual({});
  });

  it("holds only what was changed", () => {
    expect(getChanges({ ...values, category: "artifact" })).toEqual({ category: "artifact" });
    expect(getChanges({ ...values, image_url: " https://example.com/a.png " })).toEqual({
      image_url: "https://example.com/a.png",
    });
  });

  it("saves changed words together with the version they were written over", () => {
    const rows = [...openedRows, [createField("detail", { label: "Height", value: "40 m" })]];
    const { body, ...others } = getChanges(values, rows);

    expect(others).toEqual({});
    expect(body).toMatchObject({ version: 1, whole: entry.updated_at });
  });

  it("saves changed tags with the words, because only those are refused when there's a newer version", () => {
    const changes = getChanges({ ...values, tagsText: "Bells, old" });

    expect(changes.tags).toEqual(["bells", "old"]);
    expect(changes.body).toMatchObject({ whole: entry.updated_at });
  });

  it("doesn't save a field that's still empty", () => {
    expect(getChanges(values, [...openedRows, [createField("text")]], versions)).toEqual({});
  });

  it("takes the tags away together with their field", () => {
    const rows = openedRows.filter(([field]) => field.type !== "tags");
    expect(getChanges(values, rows)).toMatchObject({ tags: [] });
  });

  it("saves a title of invisible characters as no title", () => {
    expect(getChanges({ ...values, title: "\u200B" })).toEqual({ title: "" });
  });
});

describe("Only me", () => {
  const rows = [[createField("detail", { label: "Age", value: "41" }), createField("text", { content: "secret" })], [createField("tags")]];
  const toBody = (bodyRows: StoredRow[]) => ({ version: 1, rows: bodyRows }) as Exclude<Json, null>;
  const opened = { ...entry, body: toBody(rows) };
  const openedVersions = { savedEntry: opened, savedRows: rows };
  const setHidden = (id: string, hidden?: boolean) =>
    rows.map((row) => row.map((field) => (field.id === id ? withKeys(field, { hidden }) : field)));

  it("changes only the mark of its field", () => {
    const [[age, text], [tags]] = rows;
    const changes = getChanges(values, setHidden(text.id, true), openedVersions);

    expect(changes).toEqual({
      body: { version: 1, rows: [[age, { ...text, hidden: true }], [tags]], whole: entry.updated_at },
    });
  });

  it("takes hidden tags out of the open list, and puts them back", () => {
    const [, [tags]] = rows;
    const hiddenRows = setHidden(tags.id, true);
    const changes = getChanges(values, hiddenRows, openedVersions);
    expect(changes.tags).toEqual([]);
    expect(changes.body).toMatchObject({ rows: [rows[0], [{ ...tags, hidden: true, tags: ["bells"] }]] });

    const hidden = { ...entry, tags: [], body: toBody([rows[0]]), whole: { body: changes.body! } };
    const storedRows = getStoredRows(hidden);
    const hiddenValues = toLoreFormValues(hidden, storedRows);
    const hiddenVersions = { savedEntry: hidden, savedRows: storedRows };
    expect(getChanges(hiddenValues, storedRows, hiddenVersions)).toEqual({});

    const shownRows = storedRows.map((row) => row.map((field) => withKeys(field, { hidden: undefined })));
    const shown = getChanges(hiddenValues, shownRows, hiddenVersions);
    expect(shown.tags).toEqual(["bells"]);
    expect(JSON.stringify(shown.body)).not.toContain("bells");
  });
});

describe("the names of other entries", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const project = { id: "p1", title: "The Long Road", is_public: true };
  const linkedLore = new Map([[id, { id, title: "Iria the traitor", category: "character", is_public: false, project }]]);
  const link = createField("link", { target: { kind: "lore", id }, label: "Iria" });
  const linkRows = [...openedRows, [link]];
  const linkVersions = { ...versions, savedRows: linkRows };
  const newRows = [...linkRows, [createField("divider")]];
  const getLabels = (changes: object) => JSON.stringify(changes).match(/Iria[^"]*/g);

  it("are saved anew together with other words, while only the writer reads the entry", () => {
    const names = { ...PRIVATE, linkedLore };

    expect(getChanges(values, linkRows, linkVersions, names)).toEqual({});
    expect(getLabels(getChanges(values, newRows, linkVersions, names))).toEqual(["Iria the traitor"]);
  });

  it("are what the writer sees when the entry becomes public", () => {
    const names = { linkedLore, wasPublic: false, willBePublic: true };
    expect(getLabels(getChanges(values, linkRows, linkVersions, names))).toEqual(["Iria the traitor"]);
  });

  it("stay what visitors know on a page that was public and still is", () => {
    const names = { linkedLore, wasPublic: true, willBePublic: true };

    expect(getChanges(values, linkRows, linkVersions, names)).toEqual({});
    expect(getLabels(getChanges(values, newRows, linkVersions, names))).toEqual(["Iria"]);
  });

  it("are the ones readers know when it was published somewhere else, never an older one from here", () => {
    const names = { linkedLore, wasPublic: true, willBePublic: true };
    const getNewLabels = (placedNames: Map<string, string>) =>
      getLabels(getChanges(values, newRows, linkVersions, { ...names, placedNames }));

    expect(getNewLabels(new Map([[id, "Iria the quiet"]]))).toEqual(["Iria the quiet"]);
    expect(getNewLabels(new Map())).toEqual(["Iria the traitor"]);
    // No reason of its own to write over the newer words
    expect(getChanges(values, linkRows, linkVersions, { ...names, placedNames: new Map() })).toEqual({});
  });
});

describe("getFollowedValues", () => {
  const now = toLoreFormValues({ ...entry, category: "artifact", tags: ["old"] }, openedRows);

  it("takes over what was changed somewhere else", () => {
    expect(getFollowedValues(values, values, values)).toEqual({});
    expect(getFollowedValues(values, values, now)).toEqual({ category: "artifact" });
  });

  it("leaves the tags to the words, whose newer version has to be seen first", () => {
    expect(getFollowedValues(values, values, { ...values, tagsText: "" })).toEqual({});
  });

  it("keeps what the writer has changed here, except for a name that was changed after it", () => {
    const here = { ...values, title: "The Last Bell", category: "history", tagsText: "bells, north" };
    expect(getFollowedValues(here, values, { ...now, title: "The First Bell" })).toEqual({ title: "The First Bell" });
  });

  it("doesn't take what this page has sent for a change from somewhere else", () => {
    const here = { ...values, title: "The Last Bell", category: "history" };
    const sent = { ...values, title: "The Last", category: "artifact" };
    expect(getFollowedValues(here, values, sent, [{ print: "", values: sent }])).toEqual({});
    expect(getFollowedValues(here, values, { ...sent, title: "Bell" }, [{ print: "", values: sent }])).toEqual({ title: "Bell" });
  });
});

describe("a version that comes from somewhere else", () => {
  const LATER = "2026-12-29T19:00:00+00:00";
  const height = createField("detail", { label: "Height", value: "40 m" });
  const work: LoreWork = { ...versions, values: { ...values, category: "artifact" }, rows: [...openedRows, [height]] };

  it("has the same print as long as only something around the words has changed", () => {
    const print = getWordsPrint(entry);
    expect(getWordsPrint({ ...entry, title: "Renamed", folder_id: null, updated_at: LATER })).toBe(print);
    expect(getWordsPrint({ ...entry, description: "It rings twice." })).not.toBe(print);
    expect(getWordsPrint({ ...entry, whole: { body: { rows: [] } } })).not.toBe(print);
    expect(getWordsPrint({ ...entry, tags: ["bells", "north"] })).not.toBe(print);
  });

  it("never takes its new title back, although the old one still stood on this page", () => {
    const followed = followEntry(work, { ...entry, title: "The Last Bell", updated_at: LATER });
    const changes = getLoreChanges(followed, PRIVATE);

    expect(changes).toMatchObject({ category: "artifact", body: { whole: LATER } });
    expect(changes.title).toBeUndefined();
    // The fields of old lore keep their ids
    expect(followed.savedRows).toBe(openedRows);
  });

  it("gives way to the words from here once their writer has chosen that, but not in what wasn't touched", () => {
    const body = { version: 1, rows: [[{ ...height, value: "39 m" }]] };
    const newer = { ...entry, title: "The Last Bell", image_url: "https://example.com/new.png", tags: [], body, updated_at: LATER };
    const changes = getLoreChanges(overrideEntry(work, newer), PRIVATE);

    expect(changes).toMatchObject({ category: "artifact", tags: ["bells"], body: { whole: LATER } });
    expect(JSON.stringify(changes.body)).toContain("40 m");
    expect(changes).not.toHaveProperty("title");
    expect(changes).not.toHaveProperty("image_url");

    const renamed = { ...work, values: { ...work.values, title: "Mine" } };
    expect(getLoreChanges(overrideEntry(renamed, newer), PRIVATE).title).toBe("Mine");
  });
});

describe("getSaveableWork", () => {
  const age = createField("number", { label: "Age", value: "41" });
  const saved: LoreWork = { ...versions, values, rows: [...openedRows, [age]], savedRows: [...openedRows, [age]] };
  const getSaved = (work: Partial<LoreWork>) => getLoreChanges(getSaveableWork({ ...saved, ...work }), PRIVATE);

  it("holds back what can't be saved, and saves the rest", () => {
    const wrong = { ...values, title: "a".repeat(101), category: "artifact", tagsText: "#bells", image_url: "example" };
    expect(getSaved({ values: wrong })).toEqual({ category: "artifact" });
  });

  it("never takes the name away, not of a private entry either, and loses no other word", () => {
    expect(getSaved({ values: { ...values, title: " ", category: "history" } })).toEqual({ category: "history" });
    const nameless = { savedEntry: { ...entry, title: "" }, values: { ...values, title: "", category: "history" } };
    expect(getSaved(nameless)).toEqual({ category: "history" });
  });

  it("holds back one line of a field, with what stood there before", () => {
    const rows = [...openedRows, [{ ...age, label: "Years", value: "about forty" }]];
    expect(getSaved({ rows }).body).toMatchObject({ rows: [{}, {}, [{ label: "Years", value: "41" }]] });

    const fresh = createField("detail", { label: "Height", value: "x".repeat(151) });
    const body = JSON.stringify(getSaved({ rows: [...saved.rows, [fresh]] }).body);
    expect(body).toContain("Height");
    expect(body).not.toContain("xx");
  });

  it("saves the title of an entry whose words are too long", () => {
    const quotes = ["x", "y"].map((letter) => createField("quote", { value: letter.repeat(30_000) }));
    const rows = [...saved.rows, quotes];
    expect(getSaved({ rows, values: { ...values, title: "The Last Bell", tagsText: "" } })).toEqual({ title: "The Last Bell" });
  });

  it("still hides what its writer has hidden, although the words are too long", () => {
    const quotes = ["x", "y"].map((letter) => createField("quote", { value: letter.repeat(30_000) }));
    const hiddenAge = { ...age, hidden: true };
    const rows = [...openedRows, [hiddenAge], quotes];
    expect(getSaved({ rows }).body).toMatchObject({ rows: [{}, {}, [hiddenAge]] });

    // Only a copy was hidden, and the first one is gone
    const copy = createField("number", { label: "Age", value: "41", hidden: true });
    const work = { ...saved, rows: [...openedRows, [copy], quotes] };
    const { body } = getLoreChanges(getSaveableWork(work, { origins: { [copy.id]: age.id } }), PRIVATE);
    expect(body).toMatchObject({ rows: [{}, {}, [{ id: age.id, hidden: true }]] });
  });

  it("changes nothing when everything can be saved", () => {
    expect(getSaveableWork(saved)).toEqual(saved);
    expect(getSaveableWork(saved).rows[2]).toBe(saved.rows[2]);
  });
});

describe("withSavedChanges", () => {
  const secret = createField("detail", { label: "Age", value: "41", hidden: true });
  const tags = createField("tags", { hidden: true });
  const work: LoreWork = {
    ...versions,
    values: { ...values, title: "The Last Bell", tagsText: "Iron, bells", hides_cover: true },
    rows: [[openedRows[0][0], secret], [tags]],
  };
  const changes = getLoreChanges(work, PRIVATE);
  const next = withSavedChanges(work, changes);

  it("leaves nothing to save", () => {
    expect(getLoreChanges({ ...work, ...next }, PRIVATE)).toEqual({});
    expect(next.savedEntry).toMatchObject({ title: "The Last Bell", tags: [], hides_cover: true });
  });

  it("stands for the same version as the one the database gives back", () => {
    const { rows, version, cover } = changes.body as Record<string, Json>;
    const visible = { cover: "none", rows: [[openedRows[0][0]]], version: 1 } as unknown as Json;
    const stored = { ...entry, tags: [], body: visible, whole: { body: JSON.parse(JSON.stringify({ cover, rows, version })) } };
    expect(getWordsPrint(next.savedEntry)).toBe(getWordsPrint(stored));
    expect(next.savedEntry.body).toEqual(visible);
  });

  it("only moves the facts when no words were sent", () => {
    const renamed = withSavedChanges({ ...versions, values, rows: openedRows }, { title: "The Last Bell" });
    expect(renamed.savedEntry).toEqual({ ...entry, title: "The Last Bell" });
    expect(renamed.savedRows).toBe(openedRows);
  });
});
