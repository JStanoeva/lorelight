import { describe, expect, it } from "vitest";
import type { LoreDetails } from "../services/loreService.ts";
import { getFollowedValues, getLoreChanges, hasSameWords, toLoreFormValues, withNewVersion } from "./loreChanges.ts";
import { createField, getStoredRows } from "./storedFields.ts";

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

describe("getLoreChanges", () => {
  it("is empty when nothing was changed, so old entries stay as they are", () => {
    expect(getLoreChanges(values, openedRows, versions)).toEqual({});
    expect(getLoreChanges({ ...values, title: ` ${values.title} ` }, openedRows, versions)).toEqual({});
  });

  it("holds only what was changed", () => {
    expect(getLoreChanges({ ...values, category: "artifact" }, openedRows, versions)).toEqual({ category: "artifact" });
    expect(getLoreChanges({ ...values, image_url: " https://example.com/a.png " }, openedRows, versions)).toEqual({
      image_url: "https://example.com/a.png",
    });
  });

  it("saves changed words together with the version they were written over", () => {
    const rows = [...openedRows, [createField("detail", { label: "Height", value: "40 m" })]];
    const { body, ...others } = getLoreChanges(values, rows, versions);

    expect(others).toEqual({});
    expect(body).toMatchObject({ version: 1, whole: entry.updated_at });
  });

  it("saves changed tags with the words, because only those are refused when there's a newer version", () => {
    const changes = getLoreChanges({ ...values, tagsText: "Bells, old" }, openedRows, versions);

    expect(changes.tags).toEqual(["bells", "old"]);
    expect(changes.body).toMatchObject({ whole: entry.updated_at });
  });

  it("doesn't save a field that's still empty", () => {
    expect(getLoreChanges(values, [...openedRows, [createField("text")]], versions)).toEqual({});
  });

  it("gives an entry no place of its own in another folder or project", () => {
    expect(getLoreChanges({ ...values, folder_id: "" }, openedRows, versions)).toEqual({
      folder_id: null,
      position: null,
    });
    expect(getLoreChanges({ ...values, project_id: "p2", folder_id: "" }, openedRows, versions)).toEqual({
      project_id: "p2",
      folder_id: null,
      position: null,
    });
  });

  it("takes the tags away together with their field", () => {
    const rows = openedRows.filter(([field]) => field.type !== "tags");
    expect(getLoreChanges(values, rows, versions)).toMatchObject({ tags: [] });
  });

  it("keeps the version from when the entry was opened, also after a rename in the sidebar", () => {
    const renamed = { ...entry, title: "The Last Bell", updated_at: "2026-12-29T19:00:00+00:00" };
    const rows = [...openedRows, [createField("divider")]];
    const changes = getLoreChanges({ ...values, title: "The Last Bell" }, rows, { ...versions, entry: renamed });

    expect(changes.title).toBeUndefined();
    expect(changes.body).toMatchObject({ whole: entry.updated_at });
  });

  it("saves a title of invisible characters as no title", () => {
    expect(getLoreChanges({ ...values, title: "\u200B" }, openedRows, versions)).toEqual({ title: "" });
  });
});

describe("getFollowedValues", () => {
  const now = toLoreFormValues({ ...entry, category: "artifact", tags: ["old"], is_public: true }, openedRows);

  it("takes over what was changed somewhere else", () => {
    expect(getFollowedValues(values, values, values)).toEqual({});
    expect(getFollowedValues(values, values, now)).toEqual({ category: "artifact", tagsText: "old", is_public: true });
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
