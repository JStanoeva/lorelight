import { describe, expect, it } from "vitest";
import { getChangeEnd } from "./getChangeEnd.ts";

describe("getChangeEnd", () => {
  it("is right behind what has come back or gone", () => {
    expect(getChangeEnd("The bell", "The old bell")).toBe(8);
    expect(getChangeEnd("The old bell", "The bell")).toBe(4);
    expect(getChangeEnd("The bell rings", "The bell")).toBe(8);
    expect(getChangeEnd("", "Bell")).toBe(4);
  });

  it("stays at the end when the words before it end with the same letters", () => {
    expect(getChangeEnd("Bell Hall", "Bell")).toBe(4);
    expect(getChangeEnd("Bell", "Bell Hall")).toBe(9);
    expect(getChangeEnd("aaa", "a")).toBe(1);
  });

  it("never stands in the middle of an emoji", () => {
    expect(getChangeEnd("🌟", "🌙🌟")).toBe(2);
    expect(getChangeEnd("🌙", "🌟")).toBe(2);
  });
});
