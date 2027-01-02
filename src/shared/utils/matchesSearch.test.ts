import { describe, expect, it } from "vitest";
import { matchesSearch } from "./matchesSearch.ts";

describe("matchesSearch", () => {
  it("finds a part of any text, in capitals or not", () => {
    expect(matchesSearch(["The Drowned Quarter", "Greyhaven"], " greyH ")).toBe(true);
    expect(matchesSearch(["The Drowned Quarter", "Greyhaven"], "harbour")).toBe(false);
  });

  it("finds a letter whether its accent was typed with it or after it", () => {
    expect(matchesSearch(["Caf\u00e9"], "cafe\u0301")).toBe(true);
    expect(matchesSearch(["حارسة المصابيح"], "المصابيح")).toBe(true);
  });

  it("matches everything while nothing is searched for", () => {
    expect(matchesSearch([null, undefined], "  ")).toBe(true);
    expect(matchesSearch([null, undefined], "a")).toBe(false);
  });
});
