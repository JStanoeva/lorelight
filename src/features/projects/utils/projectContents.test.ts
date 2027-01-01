import { describe, expect, it } from "vitest";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import type { LoreFolder } from "../services/folderService.ts";
import type { ProjectDetails } from "../services/projectService.ts";
import {
  filterEntries,
  getFolderLabel,
  getFoldersInOrder,
  getFolderTree,
  isArranged,
  sortEntries,
  withEntryOrder,
  withFolderOrder,
  withNewEntry,
  withNewerProject,
  withoutFolder,
  withSavedEntry,
  withSavedFolder,
  withSavedProject,
} from "./projectContents.ts";
import type { FolderNode } from "./projectContents.ts";

const DATE = "2026-01-01T00:00:00+00:00";

function makeFolder(id: string, name: string, parentId: string | null = null): LoreFolder {
  return { id, name, parent_id: parentId, position: null, project_id: "p1", created_at: DATE, updated_at: DATE };
}

function makeEntry(id: string, title: string, changes: Partial<ProjectLoreEntry> = {}): ProjectLoreEntry {
  return {
    id,
    title,
    author_id: "u1",
    project_id: "p1",
    folder_id: null,
    category: "other",
    excerpt: "",
    tags: [],
    image_url: null,
    hides_cover: false,
    is_public: false,
    position: null,
    created_at: DATE,
    updated_at: DATE,
    ...changes,
  };
}

const folders = [
  makeFolder("valley", "The valley"),
  makeFolder("people", "People"),
  makeFolder("keepers", "Keepers", "people"),
  makeFolder("retired", "Retired", "keepers"),
];

const entries = [
  makeEntry("iria", "Iria", { folder_id: "keepers", tags: ["bells"] }),
  makeEntry("ferryman", "The Ferryman", { folder_id: "people" }),
  makeEntry("old", "Old Tam", { folder_id: "retired" }),
  makeEntry("winter", "The Nameless Winter"),
];

const getIds = (items: { id: string }[]) => items.map((item) => item.id);
const getShape = (nodes: FolderNode[]): unknown[] =>
  nodes.map((node) => [node.folder.id, node.entryCount, getIds(node.entries), getShape(node.subfolders)]);

describe("getFolderTree", () => {
  it("puts folders into folders, sorts them by name and counts everything inside", () => {
    const tree = getFolderTree(folders, entries);

    expect(getShape(tree.folders)).toEqual([
      ["people", 3, ["ferryman"], [["keepers", 2, ["iria"], [["retired", 1, ["old"], []]]]]],
      ["valley", 0, [], []],
    ]);
    expect(getIds(tree.unfiled)).toEqual(["winter"]);
  });

  it("leaves out the folders without entries during a search", () => {
    const tree = getFolderTree(folders, [entries[0]], true);

    expect(getShape(tree.folders)).toEqual([["people", 1, [], [["keepers", 1, ["iria"], []]]]]);
  });

  it("loses nothing when a folder or its parent is missing from the list", () => {
    const tree = getFolderTree(
      [makeFolder("lost", "Lost", "gone")],
      [makeEntry("a", "A", { folder_id: "gone" }), makeEntry("b", "B", { folder_id: "lost" })],
    );

    expect(getShape(tree.folders)).toEqual([["lost", 1, ["b"], []]]);
    expect(getIds(tree.unfiled)).toEqual(["a"]);
  });
});

describe("the names of folders", () => {
  it("name the whole way to a folder", () => {
    expect(getFolderLabel(folders, "retired")).toBe("People / Keepers / Retired");
    expect(getFolderLabel(folders, null)).toBe("");
    expect(getFolderLabel(folders, "gone")).toBe("");
  });

  it("stand in the order of the tree, each before the ones inside it", () => {
    expect(getIds(getFoldersInOrder(folders))).toEqual(["people", "keepers", "retired", "valley"]);
  });

  it("sort numbers by their value and letters with marks beside their own", () => {
    const names = ["Chapter 10", "Ärzte", "Chapter 2", "Zoo", "Arrows"].map((name) => makeFolder(name, name));
    expect(getIds(getFoldersInOrder(names))).toEqual(["Arrows", "Ärzte", "Chapter 2", "Chapter 10", "Zoo"]);
  });
});

describe("sortEntries", () => {
  const lore = [
    makeEntry("c", "Zed", { category: "character", created_at: "2026-03-01T00:00:00+00:00" }),
    makeEntry("b", "Bell 10", { category: "artifact", created_at: "2026-02-01T00:00:00+00:00" }),
    makeEntry("a", "Bell 2", { category: "artifact", created_at: "2026-02-01T00:00:00+00:00" }),
    makeEntry("d", "Abbey", { category: "location", created_at: "2026-01-01T00:00:00+00:00" }),
  ];

  it("starts with the oldest, and entries of the same moment always stand the same way", () => {
    expect(getIds(sortEntries(lore, "created"))).toEqual(["d", "a", "b", "c"]);
    expect(getIds(sortEntries(lore.toReversed(), "created"))).toEqual(["d", "a", "b", "c"]);
  });

  it("sorts by name", () => {
    expect(getIds(sortEntries(lore, "name"))).toEqual(["d", "a", "b", "c"]);
  });

  it("sorts by the category's name, then by title", () => {
    expect(getIds(sortEntries(lore, "category"))).toEqual(["a", "b", "c", "d"]);
  });

  it("keeps the writer's own order, with new entries last", () => {
    const placed = lore.map((entry) => ({ ...entry, position: { b: 1, c: 2 }[entry.id] ?? null }));

    expect(getIds(sortEntries(placed, "manual"))).toEqual(["b", "c", "d", "a"]);
    expect(getIds(sortEntries(lore, "manual"))).toEqual(getIds(sortEntries(lore, "created")));
    expect([isArranged(placed), isArranged(lore)]).toEqual([true, false]);
  });

  it("leaves the list it was given alone", () => {
    sortEntries(lore, "name");
    expect(getIds(lore)).toEqual(["c", "b", "a", "d"]);
  });
});

describe("filterEntries", () => {
  it("looks in titles, tags and the folders around an entry", () => {
    expect(getIds(filterEntries(entries, folders, "WINTER"))).toEqual(["winter"]);
    expect(getIds(filterEntries(entries, folders, "bell"))).toEqual(["iria"]);
    expect(getIds(filterEntries(entries, folders, " keepers "))).toEqual(["iria", "old"]);
    expect(filterEntries(entries, folders, "dragon")).toEqual([]);
  });

  it("shows everything without a text", () => {
    expect(filterEntries(entries, folders, "  ")).toEqual(entries);
  });
});

describe("a saved or deleted folder", () => {
  const data = { project: null, folders, entries };

  it("replaces the old one or joins the list", () => {
    const renamed = withSavedFolder(data, makeFolder("people", "Folk"));
    expect(renamed.folders).toHaveLength(4);
    expect(getFolderLabel(renamed.folders, "keepers")).toBe("Folk / Keepers");

    expect(withSavedFolder(data, makeFolder("maps", "Maps")).folders).toHaveLength(5);
  });

  it("leaves its entries unfiled and its subfolders one level up", () => {
    const after = withoutFolder(data, "keepers");

    expect(getFolderLabel(after.folders, "retired")).toBe("People / Retired");
    expect(after.entries.find((entry) => entry.id === "iria")?.folder_id).toBeNull();
    expect(after.entries.find((entry) => entry.id === "old")?.folder_id).toBe("retired");
  });

  it("moves the subfolders of a top folder to the top", () => {
    expect(getFolderLabel(withoutFolder(data, "people").folders, "retired")).toBe("Keepers / Retired");
  });
});

describe("a saved order", () => {
  const data = { project: null, folders, entries };

  it("numbers the entries it lists", () => {
    const after = withEntryOrder(data, ["winter", "iria"]);

    expect(getIds(sortEntries(after.entries, "manual"))).toEqual(["winter", "iria", "ferryman", "old"]);
  });

  it("stands above the names of the folders, until the order is empty", () => {
    const arranged = withFolderOrder(data, ["valley", "people", "keepers"]);

    expect(getIds(getFoldersInOrder(arranged.folders))).toEqual(["valley", "people", "keepers", "retired"]);
    expect(withFolderOrder(arranged, []).folders).toEqual(folders);
  });

  it("adds a new entry", () => {
    const after = withNewEntry(data, makeEntry("bridge", "", { folder_id: "people" }));

    expect(getIds(after.entries)).toEqual(["iria", "ferryman", "old", "winter", "bridge"]);
  });

  it("changes only the saved entry", () => {
    const after = withSavedEntry(data, makeEntry("winter", "The Winter With a Name"));

    expect(after.entries.map((entry) => entry.title)).toEqual(["Iria", "The Ferryman", "Old Tam", "The Winter With a Name"]);
  });

  it("leaves the list when it has moved to another project", () => {
    const after = withSavedEntry(data, makeEntry("winter", "The Winter", { project_id: "p2" }));

    expect(after.entries.map((entry) => entry.title)).toEqual(["Iria", "The Ferryman", "Old Tam"]);
  });
});

describe("a project that was changed", () => {
  const { owner, ...saved }: ProjectDetails = {
    id: "p1",
    owner_id: "u1",
    title: "The Long Road",
    description: null,
    cover_url: null,
    cover_art: null,
    genre: null,
    format: "novel",
    is_public: false,
    created_at: DATE,
    updated_at: "2026-01-02T00:00:00+00:00",
    owner: { id: "u1", username: "keeper", display_name: "The Keeper" },
  };
  const project = { ...saved, owner };
  const data = { project, entries, folders };

  it("takes what was saved, and keeps the rest", () => {
    const newer = { ...saved, title: "The Longer Road", updated_at: "2026-01-03T00:00:00+00:00" };
    expect(withSavedProject(data, newer)).toEqual({ ...data, project: { ...newer, owner } });
  });

  it("follows what an entry was told about it, but not as if it had loaded everything", () => {
    const answered = { id: "p1", title: "The Longer Road", is_public: true, updated_at: "2026-01-03T00:00:00+00:00" };
    const followed = withNewerProject(data, answered);
    expect(followed.project).toEqual({ ...project, title: "The Longer Road", is_public: true });
    expect(withNewerProject(data, { ...answered, updated_at: DATE })).toBe(data);
    expect(withNewerProject(data, { ...answered, id: "p2" })).toBe(data);
  });

  it("keeps the newest version when an older answer arrives late", () => {
    const late = { ...saved, title: "The Short Road", updated_at: "2026-01-01T00:00:00+00:00" };
    expect(withSavedProject(data, late)).toBe(data);
    expect(withSavedProject({ ...data, project: null }, late).project).toBe(null);
  });
});
