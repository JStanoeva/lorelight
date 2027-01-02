import { describe, expect, it } from "vitest";
import { getStarColor } from "./getStarColor.ts";

describe("getStarColor", () => {
  it("finds each of the database's colours", () => {
    expect(getStarColor("teal").label).toBe("Teal");
    expect(getStarColor("black").label).toBe("Black");
    expect(getStarColor("white").label).toBe("White");
  });

  it("falls back to Gold for an unknown value or a different letter case", () => {
    expect(getStarColor("orange").label).toBe("Gold");
    expect(getStarColor("Teal").label).toBe("Gold");
  });

  it("falls back to Gold for a missing value", () => {
    expect(getStarColor(null).label).toBe("Gold");
    expect(getStarColor(undefined).label).toBe("Gold");
    expect(getStarColor("").label).toBe("Gold");
  });
});
