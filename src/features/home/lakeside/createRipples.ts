import type { ColorMode } from "../../../shared/hooks/useColorMode.ts";
import type { Brush } from "./createBrush.ts";
import { createDice } from "./createDice.ts";

const { cos, sin, PI } = Math;
const DICE_START = 12033;

// x, y and size of every boat in the picture
const BOATS: Record<ColorMode, [number, number, number][]> = {
  day: [
    [722, 391, 0.51],
    [898, 383, 0.38],
    [841, 406, 0.97],
  ],
  night: [
    [875, 391, 0.53],
    [788, 408, 0.86],
  ],
};

const PATH_OF_LIGHT = ["#fff9daca", "#ffe8a6e2", "#f8c393ad"];
const OPEN_WATER = ["#ffe5acb4", "#ffd5a896", "#76548099", "#ffdab779", "#51365670"];

// The water, without the boats: they lie at anchor while the lake moves around them
function getWater(mode: ColorMode) {
  const water = new Path2D("M665 361H928L927 400L909 423L863 454L823 450L811 432L795 433L778 448L752 444L742 466H665Z");
  for (const [x, y, size] of BOATS[mode]) {
    const top = Math.max(361, y - 56 * size);
    water.rect(x - 28 * size, top, 56 * size, y - top + 1.5);
  }
  return water;
}

export function createRipples({ context, oval }: Brush, mode: ColorMode) {
  const water = getWater(mode);
  const dice = createDice(DICE_START);
  const ripples = Array.from({ length: 137 }, (_, index) => {
    const isInLight = index < 47;
    const y = isInLight ? dice.between(362, 421) : dice.between(362, 464);
    const x = isInLight ? 921 + dice.between(-1, 1) * dice.between(6, 37) : dice.between(683, 930);

    return {
      x,
      y,
      length: dice.between(4, 17) * (1 + (y - 362) / 158),
      phase: dice.between(0, 2 * PI),
      pace: dice.between(1.05, 1.85),
      width: dice.between(0.8, 2.35),
      color: dice.pick(isInLight ? PATH_OF_LIGHT : OPEN_WATER),
    };
  });

  return function drawRipples(seconds: number) {
    context.save();
    // evenodd leaves out the boats, which lie inside the water's outline
    context.clip(water, "evenodd");
    for (const ripple of ripples) {
      const cycle = seconds * ripple.pace + ripple.phase;
      const x = ripple.x + sin(seconds * 0.85 + ripple.phase) * 6;
      const y = ripple.y + sin(cycle) * 1.6;
      const halfLength = ripple.length * (0.71 + 0.27 * sin(cycle + 0.55));
      oval(x, y, halfLength, ripple.width * 0.46, ripple.color, 0.035 * cos(cycle));
    }
    context.restore();
  };
}
