import { describe, expect, it } from "vitest";
import { getTextSpacing } from "./textSpacing.ts";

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
