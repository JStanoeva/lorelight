import { describe, expect, it } from "vitest";
import type { CatalogFilters } from "../../lore/utils/catalogFilters.ts";
import { findSavedEntries, getSavedCountText } from "./savedEntries.ts";

function entry(title: string, category: string, more = {}) {
  return {
    title,
    category,
    excerpt: "",
    tags: [] as string[],
    project: { title: "Greyhaven" },
    author: { display_name: "Mira Kamen" },
    ...more,
  };
}

const entries = [
  entry("The Turning Light", "location", { excerpt: "It faces the nearest island." }),
  entry("Chapter 10", "history", { tags: ["winter"] }),
  entry("Chapter 2", "history", { project: { title: "North of June" } }),
  entry("A Lost Page", "a category from the future", { author: null }),
];

function find(filters: Partial<CatalogFilters>) {
  return findSavedEntries(entries, { q: "", category: "", sort: "newest", ...filters }).map(({ title }) => title);
}

describe("findSavedEntries", () => {
  it("keeps the order they were saved in, or turns it around", () => {
    expect(find({})).toEqual(["The Turning Light", "Chapter 10", "Chapter 2", "A Lost Page"]);
    expect(find({ sort: "oldest" })).toEqual(["A Lost Page", "Chapter 2", "Chapter 10", "The Turning Light"]);
  });

  it("sorts titles the way people count", () => {
    expect(find({ sort: "title" })).toEqual(["A Lost Page", "Chapter 2", "Chapter 10", "The Turning Light"]);
  });

  it("searches the title, the first lines, tags, the project and its author", () => {
    expect(find({ q: "turning" })).toEqual(["The Turning Light"]);
    expect(find({ q: "island" })).toEqual(["The Turning Light"]);
    expect(find({ q: "Winter" })).toEqual(["Chapter 10"]);
    expect(find({ q: "june" })).toEqual(["Chapter 2"]);
    expect(find({ q: "mira" })).toHaveLength(3);
  });

  it("shows one category, and calls an unknown one Other", () => {
    expect(find({ category: "history", q: "10" })).toEqual(["Chapter 10"]);
    expect(find({ category: "other" })).toEqual(["A Lost Page"]);
  });
});

describe("getSavedCountText", () => {
  it("counts one entry, and more", () => {
    expect([0, 1, 2].map(getSavedCountText)).toEqual(["0 saved entries", "1 saved entry", "2 saved entries"]);
  });
});
