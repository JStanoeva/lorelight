import { describe, expect, it } from "vitest";
import { cleanText, isBlank, toStorableText } from "./cleanText.ts";

describe("cleanText", () => {
  it("removes the spaces around a text, but not the ones inside", () => {
    expect(cleanText("  The  Old Bridge\n")).toBe("The  Old Bridge");
  });

  it("joins a letter and its accent, whichever way they were typed", () => {
    expect(cleanText("Cafe\u0301")).toBe("Caf\u00E9");
    expect(cleanText("Caf\u00E9")).toBe("Caf\u00E9");
  });

  it("keeps the joiner inside a Persian word", () => {
    expect(cleanText("می\u200Cخواهم")).toBe("می\u200Cخواهم");
  });
});

describe("toStorableText", () => {
  it("removes what the database can't store, and keeps the spaces around", () => {
    expect(toStorableText(" a\u0000b ")).toBe(" ab ");
    expect(toStorableText("bell \uD83E")).toBe("bell ");
    expect(toStorableText("🧀 e\u0301")).toBe("🧀 \u00E9");
  });
});

describe("isBlank", () => {
  it("is true for an empty text, spaces and invisible characters", () => {
    expect(isBlank("")).toBe(true);
    expect(isBlank(" \t\n")).toBe(true);
    expect(isBlank("\u200B\u2060\u3164")).toBe(true);
  });

  it("is false for one visible character of any kind", () => {
    // The last one is a letter from the font of an invented script
    for (const text of ["Q", "龍", "ا", "7", "?", "🧀", "\uF8D0"]) {
      expect(isBlank(text)).toBe(false);
    }
  });
});
