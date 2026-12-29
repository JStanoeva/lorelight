import { describe, expect, it } from "vitest";
import {
  getLastEditedAt,
  getProjectListFilters,
  searchProjects,
  sortProjects,
  toProjectListParams,
} from "./projectList.ts";

const project = (title: string, more = {}) => ({
  title,
  description: null,
  format: "novel",
  genre: null,
  last_edited_at: "2026-12-01T10:00:00+00:00",
  ...more,
});

const titles = (projects: { title: string }[]) => projects.map(({ title }) => title);

describe("getProjectListFilters", () => {
  it("reads the search and the order from the address", () => {
    expect(getProjectListFilters(new URLSearchParams("q=old+bridge&sort=title"))).toEqual({
      query: "old bridge",
      sort: "title",
    });
  });

  it("keeps a space at the end, so a second word can follow", () => {
    expect(getProjectListFilters(new URLSearchParams("q=old+")).query).toBe("old ");
  });

  it("shows the last edited first without an order, and with an unknown one", () => {
    expect(getProjectListFilters(new URLSearchParams())).toEqual({ query: "", sort: "edited" });
    expect(getProjectListFilters(new URLSearchParams("sort=colour")).sort).toBe("edited");
  });
});

describe("toProjectListParams", () => {
  it("leaves out an empty search and the usual order", () => {
    expect(toProjectListParams({ query: "", sort: "edited" }).toString()).toBe("");
  });

  it.each(["old bridge ", "  ", "الجسر", "橋 & 川", "a+b=c?#%", "🌙"])("gives %j back unchanged", (query) => {
    const params = new URLSearchParams(toProjectListParams({ query, sort: "oldest" }).toString());
    expect(getProjectListFilters(params)).toEqual({ query, sort: "oldest" });
  });
});

describe("searchProjects", () => {
  const projects = [
    project("The River Archive", { description: "Keepers of an old bridge", genre: "fantasy" }),
    project("Quiet Moon", { format: "tabletop_rpg", genre: "science_fiction" }),
    project("Старият мост"),
    project("أرشيف النهر"),
    project("古い橋の物語"),
  ];

  it("finds titles, descriptions, formats and genres", () => {
    expect(titles(searchProjects(projects, "river"))).toEqual(["The River Archive"]);
    expect(titles(searchProjects(projects, "OLD BRIDGE"))).toEqual(["The River Archive"]);
    expect(titles(searchProjects(projects, "tabletop"))).toEqual(["Quiet Moon"]);
    expect(titles(searchProjects(projects, "science fiction"))).toEqual(["Quiet Moon"]);
  });

  it("finds words in every script", () => {
    expect(titles(searchProjects(projects, "СТАРИЯТ"))).toEqual(["Старият мост"]);
    expect(titles(searchProjects(projects, "النهر"))).toEqual(["أرشيف النهر"]);
    expect(titles(searchProjects(projects, "橋"))).toEqual(["古い橋の物語"]);
  });

  it("finds a letter whose accent was typed separately", () => {
    expect(titles(searchProjects([project("Caf\u00e9")], "cafe\u0301"))).toEqual(["Caf\u00e9"]);
  });

  it("shows everything for an empty search and ignores spaces around the words", () => {
    expect(searchProjects(projects, "   ")).toHaveLength(projects.length);
    expect(titles(searchProjects(projects, " moon "))).toEqual(["Quiet Moon"]);
  });

  it("finds nothing for unknown words", () => {
    expect(searchProjects(projects, "zzz")).toEqual([]);
  });
});

describe("sortProjects", () => {
  const projects = [
    project("Book 10", { last_edited_at: "2026-12-03T10:00:00+00:00" }),
    project("book 2", { last_edited_at: "2026-12-05T10:00:00.5+00:00" }),
    project("Árbol", { last_edited_at: "2026-12-05T10:00:00+00:00" }),
  ];

  it("puts the last edited first, or last", () => {
    expect(titles(sortProjects(projects, "edited"))).toEqual(["book 2", "Árbol", "Book 10"]);
    expect(titles(sortProjects(projects, "oldest"))).toEqual(["Book 10", "Árbol", "book 2"]);
  });

  it("sorts titles like a reader would", () => {
    expect(titles(sortProjects(projects, "title"))).toEqual(["Árbol", "book 2", "Book 10"]);
  });

  it("leaves the list it was given alone", () => {
    const before = titles(projects);
    sortProjects(projects, "title");
    expect(titles(projects)).toEqual(before);
  });
});

describe("getLastEditedAt", () => {
  const PROJECT = "2026-12-01T10:00:00+00:00";

  it("is the newest entry's date when only the entry was edited", () => {
    expect(getLastEditedAt(PROJECT, "2026-12-01T10:00:00.25+00:00")).toBe("2026-12-01T10:00:00.25+00:00");
  });

  it("is the project's own date otherwise", () => {
    expect(getLastEditedAt(PROJECT, "2026-11-30T10:00:00+00:00")).toBe(PROJECT);
    expect(getLastEditedAt(PROJECT, undefined)).toBe(PROJECT);
  });
});
