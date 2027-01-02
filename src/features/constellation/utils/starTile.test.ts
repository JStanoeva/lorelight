import { describe, expect, it } from "vitest";
import { createStarTile, STAR_TILE } from "./starTile.ts";

describe("createStarTile", () => {
  it("makes the same sky for the same seed, and another one for another", () => {
    expect(createStarTile("one")).toEqual(createStarTile("one"));
    expect(createStarTile("one")).not.toEqual(createStarTile("two"));
  });

  it("keeps every speck on its tile", () => {
    createStarTile("one").dust.forEach(({ x, y }) => {
      expect(x).toBeLessThanOrEqual(STAR_TILE.width);
      expect(y).toBeLessThanOrEqual(STAR_TILE.height);
    });
  });
});
