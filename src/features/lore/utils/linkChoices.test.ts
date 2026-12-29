import { describe, expect, it } from "vitest";
import type { LinkedLore } from "../services/loreService.ts";
import { getLinkChoices } from "./linkChoices.ts";

function makeLore(id: string, title: string, projectId: string, projectTitle: string): LinkedLore {
  return {
    id,
    title,
    category: "other",
    is_public: false,
    project: { id: projectId, title: projectTitle, is_public: false },
  };
}

const ownLore = [
  makeLore("bridge", "The Old Bridge", "p2", "River Songs"),
  makeLore("iria", "Iria", "p1", "The Long Road"),
  makeLore("mill", "The Mill", "p1", "The Long Road"),
];
const entry = { id: "mill", project_id: "p1" };

function getTitles(searchText: string) {
  return getLinkChoices(ownLore, entry, searchText).map((lore) => lore.title);
}

describe("getLinkChoices", () => {
  it("lists the open project's lore first, without the entry itself", () => {
    expect(getTitles("")).toEqual(["Iria", "The Old Bridge"]);
  });

  it("finds an entry by its title or its project, whatever the case", () => {
    expect(getTitles("old BRIDGE")).toEqual(["The Old Bridge"]);
    expect(getTitles("river")).toEqual(["The Old Bridge"]);
    expect(getTitles("dragon")).toEqual([]);
  });
});
