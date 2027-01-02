import { createRandom, hashString } from "../../../shared/utils/seededRandom.ts";

// The stars behind the board are one tile, repeated by an SVG <pattern>: a board with a hundred
// pins then draws no more of them than an empty one
export const STAR_TILE = { width: 760, height: 620 };

const DUST_COUNT = 220;
const STAR_COUNT = 13;

function round(value: number) {
  return Math.round(value * 100) / 100;
}

// A small star with four points, its middle at x, y
function getStarPath(x: number, y: number) {
  return `M${round(x)} ${round(y - 5)}l1 4 4 1-4 1-1 4-1-4-4-1 4-1z`;
}

// The same seed always gives the same sky
export function createStarTile(seed: string) {
  const random = createRandom(hashString(`tile-${seed}`));

  const dust = Array.from({ length: DUST_COUNT }, () => ({
    x: round(random() * STAR_TILE.width),
    y: round(random() * STAR_TILE.height),
    r: round(0.3 + random() * 1.25),
    opacity: round(0.15 + random() * 0.63),
  }));
  // Six pixels from the edge, or the next tile would cut a point off
  const stars = Array.from({ length: STAR_COUNT }, () =>
    getStarPath(6 + random() * (STAR_TILE.width - 12), 6 + random() * (STAR_TILE.height - 12)),
  );

  return { dust, stars };
}
