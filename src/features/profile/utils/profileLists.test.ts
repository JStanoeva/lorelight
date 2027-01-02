import { describe, expect, it } from "vitest";
import { getSpotlightProject, sortByNewest } from "./profileLists.ts";

describe("sortByNewest", () => {
  it("puts the newest item first and leaves the original list as it was", () => {
    const items = [
      { id: "a", updated_at: "2026-10-01" },
      { id: "b", updated_at: "2026-10-20" },
    ];

    expect(sortByNewest(items, "updated_at").map((item) => item.id)).toEqual(["b", "a"]);
    expect(items[0].id).toBe("a");
  });

  it("orders items with the same date by id", () => {
    const items = [
      { id: "b", saved_at: "2026-10-20" },
      { id: "a", saved_at: "2026-10-20" },
    ];

    expect(sortByNewest(items, "saved_at").map((item) => item.id)).toEqual(["a", "b"]);
  });

  it("puts items with a missing or unreadable date last", () => {
    const items = [
      { id: "a", created_at: null },
      { id: "b", created_at: "not a date" },
      { id: "c", created_at: "2026-10-20" },
    ];

    expect(sortByNewest(items, "created_at").map((item) => item.id)).toEqual(["c", "a", "b"]);
  });
});

describe("getSpotlightProject", () => {
  it("returns the most recently updated public project, even when a private one is newer", () => {
    const projects = [
      { id: "a", is_public: false, updated_at: "2026-10-20" },
      { id: "b", is_public: true, updated_at: "2026-10-10" },
      { id: "c", is_public: true, updated_at: "2026-10-01" },
    ];

    expect(getSpotlightProject(projects)?.id).toBe("b");
  });

  it("returns null without a public project", () => {
    expect(getSpotlightProject([])).toBeNull();
    expect(getSpotlightProject([{ id: "a", is_public: false, updated_at: "2026-10-20" }])).toBeNull();
  });
});
