import { describe, expect, it } from "vitest";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import type { LoreFolder } from "../services/folderService.ts";
import { getEntryDrop, getFolderDrop } from "./dropTarget.ts";

const DATE = "2026-01-01T00:00:00+00:00";

function makeFolder(id: string, parentId: string | null = null, name = id): LoreFolder {
  return { id, name, parent_id: parentId, position: null, project_id: "p1", created_at: DATE, updated_at: DATE };
}

function makeEntry(id: string, folderId: string | null): ProjectLoreEntry {
  return {
    id,
    author_id: "u1",
    project_id: "p1",
    folder_id: folderId,
    title: id,
    category: "other",
    excerpt: "",
    tags: [],
    image_url: null,
    hides_cover: false,
    is_public: false,
    position: null,
    created_at: DATE,
    updated_at: DATE,
  };
}

describe("getEntryDrop", () => {
  const entries = [
    makeEntry("iria", "people"),
    makeEntry("bridge", null),
    makeEntry("tamsin", "people"),
    makeEntry("oswin", "people"),
  ];
  const drop = (id: string, type: "entry" | "index" | "folder", targetId: string, ratio = 0.5) =>
    getEntryDrop(entries, id, { type, id: targetId }, ratio);

  it("goes into a folder, or out of all of them", () => {
    expect(drop("bridge", "folder", "people")).toEqual({ mark: "inside", parentId: "people" });
    expect(getEntryDrop(entries, "iria", { type: "unfiled" }, 0.5)).toEqual({ mark: "inside", parentId: null });
  });

  it("does nothing where it already is", () => {
    expect(drop("iria", "folder", "people")).toBeNull();
    expect(getEntryDrop(entries, "bridge", { type: "unfiled" }, 0.5)).toBeNull();
    expect(drop("iria", "entry", "iria")).toBeNull();
    expect(getEntryDrop(entries, "iria", { type: "project" }, 0.5)).toBeNull();
  });

  it("passes its neighbour when it's dropped on the neighbour's middle", () => {
    const after = { mark: "after", parentId: "people", place: { besideId: "tamsin", isAfter: true } };
    const before = { mark: "before", parentId: "people", place: { besideId: "tamsin", isAfter: false } };

    expect(drop("iria", "entry", "tamsin")).toMatchObject(after);
    expect(drop("oswin", "entry", "tamsin")).toMatchObject(before);
    expect(drop("iria", "entry", "tamsin", 0.2)).toBeNull();
  });

  it("joins another folder right at the line", () => {
    const place = { besideId: "tamsin", isAfter: false };

    expect(drop("bridge", "entry", "tamsin", 0.3)).toMatchObject({ mark: "before", parentId: "people", place });
  });

  it("only changes the order in the project's own list", () => {
    const place = { besideId: "oswin", isAfter: true };

    expect(drop("bridge", "index", "oswin", 0.9)).toEqual({ mark: "after", parentId: null, place, isInIndex: true });
    expect(drop("bridge", "index", "iria", 0.9)).toBeNull();
  });
});

describe("getFolderDrop", () => {
  const folders = [
    makeFolder("letters"),
    makeFolder("people"),
    makeFolder("keepers", "people"),
    makeFolder("retired", "keepers"),
    makeFolder("places"),
    makeFolder("namesake", "places", "People"),
  ];
  const drop = (id: string, targetId: string, ratio: number) =>
    getFolderDrop(folders, id, { type: "folder", id: targetId }, ratio);

  it("goes inside in the middle of a row, and beside it at the edges", () => {
    expect(drop("letters", "people", 0.5)).toEqual({ mark: "inside", parentId: "people" });
    expect(drop("letters", "places", 0.1)).toEqual({
      mark: "before",
      parentId: null,
      place: { besideId: "places", isAfter: false },
    });
    expect(drop("letters", "keepers", 0.9)).toEqual({
      mark: "after",
      parentId: "people",
      place: { besideId: "keepers", isAfter: true },
    });
  });

  it("does nothing where it already is", () => {
    expect(drop("letters", "letters", 0.5)).toBeNull();
    expect(drop("keepers", "people", 0.5)).toBeNull();
    expect(drop("letters", "people", 0.1)).toBeNull();
    expect(getFolderDrop(folders, "letters", { type: "project" }, 0.5)).toBeNull();
    expect(getFolderDrop(folders, "places", { type: "unfiled" }, 0.5)).toBeNull();
    expect(getFolderDrop(folders, "letters", { type: "entry", id: "iria" }, 0.5)).toBeNull();
  });

  it("comes back to the top on the project, or last above Unfiled", () => {
    expect(getFolderDrop(folders, "keepers", { type: "project" }, 0.5)).toEqual({ mark: "inside", parentId: null });
    expect(getFolderDrop(folders, "letters", { type: "unfiled" }, 0.5)).toEqual({
      mark: "before",
      parentId: null,
      place: { besideId: "places", isAfter: true },
    });
  });

  it("says why it can't go somewhere", () => {
    expect(drop("people", "retired", 0.5)).toMatchObject({ mark: "blocked", error: "A folder can't go into itself." });
    expect(drop("people", "letters", 0.5)).toMatchObject({ mark: "blocked", error: "Folders can be 3 levels deep." });
    expect(getFolderDrop(folders, "namesake", { type: "project" }, 0.5)).toMatchObject({
      mark: "blocked",
      error: "There's already a folder with that name here.",
    });
  });
});
