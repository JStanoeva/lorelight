import { describe, expect, it } from "vitest";
import { changeSpacing, getBlockSpacing, getTextSpacing } from "./textSpacing.ts";

describe("getTextSpacing", () => {
  it("keeps what's inside the limits", () => {
    expect(getTextSpacing({ letters: 0.02, lines: 1.7, paragraph: 0.4 })).toEqual({
      letters: 0.02,
      lines: 1.7,
      paragraph: 0.4,
    });
  });

  it("stops at the limits", () => {
    expect(getTextSpacing({ letters: 5000, lines: 5000, paragraph: 5000 })).toEqual({
      letters: 0.2,
      lines: 2.5,
      paragraph: 2,
    });
    expect(getTextSpacing({ letters: -5, lines: 0, paragraph: -1 })).toEqual({
      letters: -0.03,
      lines: 1.15,
      paragraph: 0,
    });
  });

  it("ignores everything that isn't a number", () => {
    const nothing = { letters: undefined, lines: undefined, paragraph: undefined };
    for (const value of [undefined, null, "wide", [], { letters: "1em; color: red", lines: null, paragraph: {} }]) {
      expect(getTextSpacing(value)).toEqual(nothing);
    }
    expect(getTextSpacing({ letters: Number.NaN, lines: Number.POSITIVE_INFINITY })).toEqual(nothing);
  });
});

describe("changeSpacing", () => {
  it("stores only what differs from the usual look", () => {
    const wider = changeSpacing({}, "letters", 0.05);
    expect(wider).toEqual({ letters: 0.05 });
    expect(changeSpacing(wider ?? {}, "lines", 2)).toEqual({ letters: 0.05, lines: 2 });
    expect(changeSpacing({ letters: 0.05, lines: 2 }, "lines", 1.56)).toEqual({ letters: 0.05 });
    expect(changeSpacing({ letters: 0.05 }, "letters", 0)).toBeUndefined();
  });
});

describe("getBlockSpacing", () => {
  it("never pulls letters apart that join", () => {
    expect(getBlockSpacing("The old bell", { letters: 0.1 }).letterSpacing).toBe("0.1em");
    expect(getBlockSpacing("הפעמון הישן", { letters: 0.1 }).letterSpacing).toBe("0.1em");
    expect(getBlockSpacing("الجرس القديم", { letters: 0.1 }).letterSpacing).toBeUndefined();
    expect(getBlockSpacing("पुरानी घंटी", { letters: 0.1 }).letterSpacing).toBeUndefined();
  });

  it("leaves room for the marks of other scripts", () => {
    expect(getBlockSpacing("The old bell", { lines: 1.15 }).lineHeight).toBe(1.15);
    expect(getBlockSpacing("पुरानी घंटी", { lines: 1.15 }).lineHeight).toBe(1.4);
    expect(getBlockSpacing("पुरानी घंटी", { lines: 2 }).lineHeight).toBe(2);
    expect(getBlockSpacing("पुरानी घंटी", {}).lineHeight).toBeUndefined();
  });
});
