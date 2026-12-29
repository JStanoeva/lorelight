import { describe, expect, it } from "vitest";
import { ALL_CATEGORIES, LORE_CATEGORIES } from "../constants/categories.ts";
import { getCategory } from "./getCategory.ts";

// Only the file names are read, never the pictures
const files = Object.keys(import.meta.glob("/public/covers/lore/*.webp"));

describe("getCategory", () => {
  it("finds a category and falls back to Other", () => {
    expect(getCategory("fauna").label).toBe("Fauna");
    expect(getCategory("dragons").label).toBe("Other");
  });

  it("keeps the names from before, with a drawing of today", () => {
    expect(getCategory("creature")).toMatchObject({ label: "Creature", picture: "lore/fauna" });
    expect(getCategory("event")).toMatchObject({ label: "Event", picture: "lore/history" });
  });
});

describe("the categories", () => {
  it("are fourteen, and none of the old names can be chosen", () => {
    expect(LORE_CATEGORIES).toHaveLength(14);
    expect(LORE_CATEGORIES.map(({ value }) => value)).not.toContain("creature");
    expect(new Set(ALL_CATEGORIES.map(({ value }) => value)).size).toBe(16);
  });

  it("have a drawing in three widths each", () => {
    expect(files.toSorted()).toEqual(
      LORE_CATEGORIES.flatMap(({ picture }) =>
        [480, 960, 1440].map((width) => `/public/covers/${picture}-${width}.webp`),
      ).toSorted(),
    );
  });
});
