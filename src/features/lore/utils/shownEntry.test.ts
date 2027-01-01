import { describe, expect, it } from "vitest";
import type { LoreDetails, ProjectLoreEntry } from "../services/loreService.ts";
import { getShownEntry, isNewer } from "./shownEntry.ts";

const OLD = "2026-12-01T00:00:00+00:00";
const NEW = "2026-12-29T18:00:00.123456+00:00";
const owner = { id: "u1", username: "keeper", display_name: "The Keeper" };
const project = { id: "p1", title: "Emberfall", is_public: true, updated_at: OLD, owner };

const listed: ProjectLoreEntry = {
  id: "bell",
  author_id: "u1",
  project_id: "p1",
  folder_id: "towers",
  title: "The Thirteenth Bell",
  category: "location",
  excerpt: "It rings once.",
  tags: ["bells"],
  image_url: null,
  hides_cover: true,
  is_public: true,
  position: null,
  created_at: OLD,
  updated_at: OLD,
};

const entry: LoreDetails = {
  ...listed,
  description: "It rings once.",
  body: { version: 1, rows: [] },
  whole: null,
  appreciation_count: 3,
  author: owner,
  project: { id: "p1", title: "Emberfall", is_public: true, updated_at: OLD },
  folder: { id: "towers", name: "Towers" },
};

describe("isNewer", () => {
  it("compares dates however they're written", () => {
    expect(isNewer({ updated_at: NEW }, { updated_at: OLD })).toBe(true);
    expect(isNewer({ updated_at: OLD }, { updated_at: OLD })).toBe(false);
    expect(isNewer({ updated_at: "2026-12-01T02:00:00+02:00" }, { updated_at: OLD })).toBe(false);
  });
});

describe("getShownEntry", () => {
  const list = { project, entries: [listed] };

  it("shows the words from an earlier visit", () => {
    expect(getShownEntry("bell", entry, true, list)).toEqual({ entry, areWordsMissing: false });
  });

  it("gives them the name, the folder and the project of now, but not a new date", () => {
    const renamed = { ...listed, title: "The Last Bell", folder_id: null, updated_at: NEW };
    const shown = getShownEntry("bell", entry, true, { project: { ...project, is_public: false }, entries: [renamed] });

    expect(shown.entry).toMatchObject({
      title: "The Last Bell",
      folder_id: null,
      description: "It rings once.",
      appreciation_count: 3,
      updated_at: OLD,
      project: { id: "p1", title: "Emberfall", is_public: false },
    });
  });

  it("keeps the loaded name when the sidebar's is older", () => {
    const newer = { ...entry, title: "The First Bell", updated_at: NEW };
    expect(getShownEntry("bell", newer, false, list).entry?.title).toBe("The First Bell");
  });

  it("shows what the sidebar knows until the words arrive", () => {
    const { entry: shown, areWordsMissing } = getShownEntry("bell", null, true, list);

    expect(areWordsMissing).toBe(true);
    expect(shown).toMatchObject({ title: "The Thirteenth Bell", hides_cover: true, author: owner });
    expect(shown).toMatchObject({ body: null, tags: [] });
  });

  it("shows nothing for an entry that couldn't be loaded, or that isn't there", () => {
    expect(getShownEntry("bell", null, false, list).entry).toBeNull();
    expect(getShownEntry("other", null, true, list).entry).toBeNull();
  });

  it("doesn't bring a deleted entry back", () => {
    expect(getShownEntry("bell", entry, true, { project, entries: [] }).entry).toBeNull();
  });

  it("keeps a loaded entry the sidebar doesn't know, such as one that is just leaving the project", () => {
    expect(getShownEntry("bell", entry, false, { project, entries: [] }).entry).toBe(entry);
    expect(getShownEntry("bell", entry, true, { project: null, entries: [] }).entry).toBe(entry);
    expect(getShownEntry("bell", entry, true, { project: { ...project, id: "p2" }, entries: [] }).entry).toBe(entry);
  });
});
