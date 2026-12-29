import { describe, expect, it } from "vitest";
import type { LoreFolder } from "../services/folderService.ts";
import { canPlaceFolder, placeBeside, placeEntry } from "./arrangement.ts";

const DATE = "2026-01-01T00:00:00+00:00";

function makeFolder(id: string, parentId: string | null = null): LoreFolder {
  return { id, name: id, parent_id: parentId, position: null, project_id: "p1", created_at: DATE, updated_at: DATE };
}

describe("placeBeside", () => {
  it("moves an item before or after another one", () => {
    expect(placeBeside(["a", "b", "c"], "a", "c", false)).toEqual(["b", "a", "c"]);
    expect(placeBeside(["a", "b", "c"], "a", "c", true)).toEqual(["b", "c", "a"]);
    expect(placeBeside(["a", "b", "c"], "c", "a", false)).toEqual(["c", "a", "b"]);
  });

  it("adds an item that wasn't in the list", () => {
    expect(placeBeside(["a", "b"], "new", "a", true)).toEqual(["a", "new", "b"]);
  });
});

describe("placeEntry", () => {
  // a1 to a3 stand in one folder, b1 and b2 in another
  const projectIds = ["a1", "b1", "a2", "b2", "a3"];

  it("changes the places inside one folder and leaves the others alone", () => {
    expect(placeEntry(projectIds, ["a1", "a2", "a3"], "a3", "a1", false)).toEqual(["a3", "b1", "a1", "b2", "a2"]);
  });

  it("starts from the order on the screen", () => {
    expect(placeEntry(projectIds, ["a3", "a2", "a1"], "a1", "a2", false)).toEqual(["a3", "b1", "a1", "b2", "a2"]);
  });
});

describe("canPlaceFolder", () => {
  const folders = [
    makeFolder("people"),
    makeFolder("keepers", "people"),
    makeFolder("retired", "keepers"),
    makeFolder("letters"),
    makeFolder("sealed", "letters"),
  ];

  it("allows the top level and three levels in all", () => {
    expect(canPlaceFolder(folders, "retired", null)).toBe(true);
    expect(canPlaceFolder(folders, "sealed", "people")).toBe(true);
    expect(canPlaceFolder(folders, "sealed", "keepers")).toBe(true);
    expect(canPlaceFolder(folders, "letters", "people")).toBe(true);
  });

  it("refuses a fourth level, counting what's inside the folder", () => {
    expect(canPlaceFolder(folders, "sealed", "retired")).toBe(false);
    expect(canPlaceFolder(folders, "letters", "keepers")).toBe(false);
  });

  it("refuses the folder itself and the ones inside it", () => {
    expect(canPlaceFolder(folders, "people", "people")).toBe(false);
    expect(canPlaceFolder(folders, "people", "retired")).toBe(false);
  });
});
