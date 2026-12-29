import { describe, expect, it } from "vitest";
import { getFirstLetter, getTextAttributes, hasJoinedLetters, startsWithEuropeanLetter } from "./writingSystem.ts";

describe("getTextAttributes", () => {
  it.each([
    ["Arabic", "الجسر القديم"],
    ["Persian", "پل قدیمی"],
    ["Hebrew", "הגשר הישן"],
  ])("writes %s from right to left", (_language, text) => {
    expect(getTextAttributes(text)).toEqual({ dir: "rtl", "data-script": "other" });
  });

  it.each([
    ["English", "The Old Bridge"],
    ["Bulgarian", "Старият мост"],
    ["Greek", "Η παλιά γέφυρα"],
    ["Vietnamese", "Cây cầu cũ"],
  ])("leaves %s as it is", (_language, text) => {
    expect(getTextAttributes(text)).toEqual({ dir: "ltr" });
  });

  it.each([
    ["Hindi", "पुराना पुल"],
    ["Thai", "สะพานเก่า"],
    ["Chinese", "古橋"],
  ])("marks %s as a script of its own, without guessing the language", (_language, text) => {
    expect(getTextAttributes(text)).toEqual({ dir: "ltr", "data-script": "other" });
  });

  it("recognises Japanese by its kana and Korean by its hangul", () => {
    expect(getTextAttributes("古い橋の物語").lang).toBe("ja");
    expect(getTextAttributes("오래된 다리").lang).toBe("ko");
  });

  it("lets most of the letters decide in a mixed text", () => {
    expect(getTextAttributes("Iva قالت إن الجسر القديم لا ينام").dir).toBe("rtl");
    expect(getTextAttributes("The bridge is called الجسر by the river people").dir).toBe("ltr");
    expect(getTextAttributes("The word for bridge is はし in the old tongue").lang).toBeUndefined();
  });

  it("says nothing about a text without letters", () => {
    expect(getTextAttributes("")).toEqual({});
    expect(getTextAttributes("1204 ✦")).toEqual({});
  });
});

describe("hasJoinedLetters", () => {
  it.each(["الجسر القديم", "पुराना पुल", "পুরনো সেতু", "ཟམ་པ་རྙིང་པ", "The bridge called पुल"])("is true for %s", (text) => {
    expect(hasJoinedLetters(text)).toBe(true);
  });

  it.each(["The Old Bridge", "Старият мост", "הגשר הישן", "古い橋", "오래된 다리", "สะพานเก่า"])("is false for %s", (text) => {
    expect(hasJoinedLetters(text)).toBe(false);
  });
});

describe("startsWithEuropeanLetter", () => {
  it("is true only for a Latin, Greek or Cyrillic letter", () => {
    expect(startsWithEuropeanLetter("Every spring")).toBe(true);
    expect(startsWithEuropeanLetter("Мостът")).toBe(true);
    expect(startsWithEuropeanLetter("الجسر")).toBe(false);
    expect(startsWithEuropeanLetter("古橋")).toBe(false);
    expect(startsWithEuropeanLetter("“Every spring”")).toBe(false);
    expect(startsWithEuropeanLetter("3 bridges")).toBe(false);
  });
});

describe("getFirstLetter", () => {
  it("capitalises scripts that have capitals", () => {
    expect(getFirstLetter("maker")).toBe("M");
    expect(getFirstLetter("  мила")).toBe("М");
  });

  it("leaves other scripts alone", () => {
    expect(getFirstLetter("ნინო")).toBe("ნ");
    expect(getFirstLetter("ليلى")).toBe("ل");
  });

  it("never cuts a character in half", () => {
    expect(getFirstLetter("𠮷野")).toBe("𠮷");
    expect(getFirstLetter("👩‍🚀 Vera")).toBe("👩‍🚀");
    expect(getFirstLetter("e\u0301lan")).toBe("E\u0301");
  });

  it("returns an empty text for an empty name", () => {
    expect(getFirstLetter("")).toBe("");
  });
});
