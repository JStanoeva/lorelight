import { describe, expect, it } from "vitest";
import { GENRE_COVERS, LANDSCAPE_COVERS } from "../constants/coverArt.ts";
import { PROJECT_GENRES } from "../constants/genres.ts";
import { getDefaultCover, getDrawnCover, getRibbon } from "./projectCover.ts";

// Only the file names are read, never the pictures
const files = Object.keys(import.meta.glob("/public/covers/*.webp"));

describe("getDefaultCover", () => {
  it("has a cover of its own for every genre, named like the genre", () => {
    const covers = PROJECT_GENRES.map(({ value }) => getDefaultCover(value));

    expect(new Set([...covers, "genre-none"]).size).toBe(PROJECT_GENRES.length + 1);
    expect(covers.map((cover) => GENRE_COVERS.find(({ value }) => value === cover)?.label)).toEqual(
      PROJECT_GENRES.map(({ label }) => label),
    );
  });

  it("falls back to the cover for no genre", () => {
    expect(getDefaultCover(null)).toBe("genre-none");
    expect(getDefaultCover("")).toBe("genre-none");
    expect(getDefaultCover("cookbook")).toBe("genre-none");
  });
});

describe("getDrawnCover", () => {
  it("keeps a chosen cover whatever the genre is", () => {
    expect(getDrawnCover({ cover_art: "abbey", genre: "horror" })).toBe("abbey");
    expect(getDrawnCover({ cover_art: "genre-romance", genre: null })).toBe("genre-romance");
  });

  it("follows the genre while nothing, or nothing known, is chosen", () => {
    expect(getDrawnCover({ cover_art: null, genre: "horror" })).toBe("genre-horror");
    expect(getDrawnCover({ cover_art: "a-later-drawing", genre: "horror" })).toBe("genre-horror");
  });
});

describe("getRibbon", () => {
  it("belongs to the drawing that is shown", () => {
    expect(getRibbon({ cover_art: "winter", genre: "horror" })?.icon).toBe("snow");
    expect(getRibbon({ cover_art: null, genre: "science_fiction" })?.icon).toBe("planet");
    expect(getRibbon({ cover_art: null, genre: null })?.value).toBe("genre-none");
  });
});

describe("the drawings", () => {
  it("are there in three widths, with names the database accepts", () => {
    const covers = [...GENRE_COVERS, ...LANDSCAPE_COVERS].map(({ value }) => value);

    expect(covers.filter((cover) => !/^[a-z0-9-]{1,30}$/.test(cover))).toEqual([]);
    expect(files.toSorted()).toEqual(
      covers.flatMap((cover) => [480, 960, 1440].map((width) => `/public/covers/${cover}-${width}.webp`)).toSorted(),
    );
  });
});
