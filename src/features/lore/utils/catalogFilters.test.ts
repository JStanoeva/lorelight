import { describe, expect, it } from "vitest";
import {
  getCatalogFilters,
  getCategoryFilter,
  getCategoryOptions,
  hasActiveFilters,
  toCatalogSearchParams,
} from "./catalogFilters.ts";

describe("getCategoryFilter", () => {
  it("accepts a category in any letter case", () => {
    expect(getCategoryFilter(new URLSearchParams("category=LOCATION"))).toBe("location");
  });

  it("ignores an unknown or missing category", () => {
    expect(getCategoryFilter(new URLSearchParams("category=Dragons"))).toBe("");
    expect(getCategoryFilter(new URLSearchParams(""))).toBe("");
  });
});

describe("getCategoryOptions", () => {
  it("offers every category that writers can choose, after all of them together", () => {
    const options = getCategoryOptions("magic");
    expect(options).toHaveLength(15);
    expect(options[0]).toEqual({ value: "", label: "All categories" });
    expect(options.some(({ value }) => value === "creature")).toBe(false);
  });

  it("keeps an older category while a link asks for it", () => {
    expect(getCategoryOptions("creature")).toContainEqual({ value: "creature", label: "Creature" });
    expect(getCategoryOptions("creature").some(({ value }) => value === "event")).toBe(false);
  });
});

describe("getCatalogFilters", () => {
  it("reads the search, category and sort from the URL", () => {
    expect(getCatalogFilters(new URLSearchParams("q=bell&category=location&sort=oldest"))).toEqual({
      q: "bell",
      category: "location",
      sort: "oldest",
    });
  });

  it("keeps the space at the end of a search that's still being typed", () => {
    expect(getCatalogFilters(new URLSearchParams({ q: "the bell " })).q).toBe("the bell ");
  });

  it("accepts a sort in any letter case and ignores an unknown one", () => {
    expect(getCatalogFilters(new URLSearchParams("sort=OLDEST")).sort).toBe("oldest");
    expect(getCatalogFilters(new URLSearchParams("sort=title")).sort).toBe("title");
    expect(getCatalogFilters(new URLSearchParams("sort=sideways")).sort).toBe("newest");
  });

  it("shows all categories, newest first, when the URL has no filters", () => {
    expect(getCatalogFilters(new URLSearchParams(""))).toEqual({ q: "", category: "", sort: "newest" });
  });
});

describe("toCatalogSearchParams", () => {
  it("leaves empty values and the default sort out of the URL", () => {
    expect(toCatalogSearchParams({ q: "", category: "", sort: "newest" }).toString()).toBe("");
    expect(toCatalogSearchParams({ q: "bell", category: "", sort: "newest" }).toString()).toBe("q=bell");
  });

  it("writes every filter that is set", () => {
    const params = toCatalogSearchParams({ q: "bell", category: "location", sort: "oldest" });
    expect(params.toString()).toBe("q=bell&category=location&sort=oldest");
  });
});

describe("hasActiveFilters", () => {
  it("counts the search and the category, but not the sort", () => {
    expect(hasActiveFilters({ q: "bell", category: "" })).toBe(true);
    expect(hasActiveFilters({ q: "", category: "event" })).toBe(true);
    expect(hasActiveFilters({ q: " ", category: "", sort: "oldest" })).toBe(false);
  });
});
