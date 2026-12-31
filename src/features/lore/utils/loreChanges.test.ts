import { describe, expect, it } from "vitest";
import type { Json } from "../../../lib/database.types.ts";
import type { LoreDetails } from "../services/loreService.ts";
import { withKeys } from "./arrangeFields.ts";
import { getFollowedValues, getLoreChanges, hasSameWords, toLoreFormValues, withNewVersion } from "./loreChanges.ts";
import type { NameRule } from "./loreChanges.ts";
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
  project: { id: "p1", title: "The Long Road", is_public: false },
  folder: { id: "towers", name: "Towers" },
  appreciation_count: 0,
};
const openedRows = getStoredRows(entry);
const values = toLoreFormValues(entry, openedRows);
const versions = { entry, openedEntry: entry, openedRows };
const PRIVATE = { linkedLore: new Map(), wasPublic: false, willBePublic: false };

function getChanges(newValues = values, rows = openedRows, newVersions = versions, names: NameRule = PRIVATE) {
  return getLoreChanges(newValues, rows, newVersions, names);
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

  it("gives an entry no place of its own in another folder or project", () => {
    expect(getChanges({ ...values, folder_id: "" })).toEqual({
      folder_id: null,
      position: null,
    });
    expect(getChanges({ ...values, project_id: "p2", folder_id: "" })).toEqual({
      project_id: "p2",
      folder_id: null,
      position: null,
    });
  });

  it("takes the tags away together with their field", () => {
    const rows = openedRows.filter(([field]) => field.type !== "tags");
    expect(getChanges(values, rows)).toMatchObject({ tags: [] });
  });

  it("keeps the version from when the entry was opened, also after a rename in the sidebar", () => {
    const renamed = { ...entry, title: "The Last Bell", updated_at: "2026-12-29T19:00:00+00:00" };
    const rows = [...openedRows, [createField("divider")]];
    const changes = getChanges({ ...values, title: "The Last Bell" }, rows, { ...versions, entry: renamed });

    expect(changes.title).toBeUndefined();
    expect(changes.body).toMatchObject({ whole: entry.updated_at });
  });

  it("saves a title of invisible characters as no title", () => {
    expect(getChanges({ ...values, title: "\u200B" })).toEqual({ title: "" });
  });
});

describe("Only me", () => {
  const rows = [[createField("detail", { label: "Age", value: "41" }), createField("text", { content: "secret" })], [createField("tags")]];
  const toBody = (bodyRows: StoredRow[]) => ({ version: 1, rows: bodyRows }) as Exclude<Json, null>;
  const opened = { ...entry, body: toBody(rows) };
  const openedVersions = { entry: opened, openedEntry: opened, openedRows: rows };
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
    const hiddenVersions = { entry: hidden, openedEntry: hidden, openedRows: storedRows };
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
  const linkVersions = { ...versions, openedRows: linkRows };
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
  const now = toLoreFormValues({ ...entry, category: "artifact", tags: ["old"], is_public: true }, openedRows);

  it("takes over what was changed somewhere else", () => {
    expect(getFollowedValues(values, values, values)).toEqual({});
    expect(getFollowedValues(values, values, now)).toEqual({ category: "artifact", is_public: true });
  });

  it("leaves the tags to the words, whose newer version has to be seen first", () => {
    expect(getFollowedValues(values, values, { ...values, tagsText: "" })).toEqual({});
  });

  it("keeps what the writer has changed here, except for a name that was changed after it", () => {
    const here = { ...values, title: "The Last Bell", category: "history", tagsText: "bells, north" };

    expect(getFollowedValues(here, values, { ...now, title: "The First Bell" })).toEqual({
      title: "The First Bell",
      is_public: true,
    });
  });

  it("follows into another folder, unless the entry is about to leave the project", () => {
    const moved = { ...values, folder_id: "cellars" };

    expect(getFollowedValues({ ...values, folder_id: "" }, values, moved)).toEqual({ folder_id: "cellars" });
    expect(getFollowedValues({ ...values, project_id: "p2", folder_id: "" }, values, moved)).toEqual({});
  });
});

describe("hasSameWords", () => {
  it("is true when only something around the words changed", () => {
    expect(hasSameWords({ ...entry, title: "Renamed", folder_id: null }, entry)).toBe(true);
    expect(hasSameWords({ ...entry, description: "It rings twice." }, entry)).toBe(false);
    expect(hasSameWords({ ...entry, whole: { body: { rows: [] } } }, entry)).toBe(false);
    expect(hasSameWords({ ...entry, tags: ["bells", "north"] }, entry)).toBe(false);
  });
});

describe("withNewVersion", () => {
  it("only touches changes that have words", () => {
    expect(withNewVersion({ title: "New" }, "later")).toEqual({ title: "New" });
    expect(withNewVersion({ body: { rows: [], whole: "earlier" } }, "later")).toEqual({
      body: { rows: [], whole: "later" },
    });
  });
});
