import { describe, expect, it } from "vitest";
import { getEntryTitle } from "./entryTitle.ts";

const first = { id: "a", title: "", created_at: "2026-12-29T18:00:00+00:00" };
const named = { id: "b", title: "The Old Bridge", created_at: "2026-12-29T18:05:00+00:00" };
const second = { id: "c", title: "  ", created_at: "2026-12-29T18:10:00+00:00" };

describe("getEntryTitle", () => {
  it("is the entry's own title when it has one", () => {
    expect(getEntryTitle(named, [first, named, second])).toBe("The Old Bridge");
  });

  it("numbers the nameless entries of a project by their age", () => {
    expect(getEntryTitle(first, [second, named, first])).toBe("Untitled entry");
    expect(getEntryTitle(second, [second, named, first])).toBe("Untitled entry 2");
  });

  it("has no number outside of a project's lists", () => {
    expect(getEntryTitle(second)).toBe("Untitled entry");
  });
});
