import type { Brush } from "./createBrush.ts";

const { cos, sin } = Math;
const DARK = "#472132";
const LIGHT = "#fff4bc";
const UPPER = "M0 1C.2 -3 5 -11.2 12.5 -12C16 -12 14 -5 11 -2L7 1.4L1 3Z";
const LOWER = "M.4 1C7 -2 12.2 2 10.1 5L8.7 5.3L8.1 7Q5 10 2.8 7.6Q1 6 0 2Z";

// Rests on a flower by the lake. The feet never move, only the two sides lift and fold.
export function createGardenGuest({ fill, stroke, oval, dot, wash, at }: Brush) {
  return function drawGardenGuest(seconds: number) {
    const fold = 0.5 + 0.5 * cos(5.3 * seconds + 0.57 * sin(2.4 * seconds));

    at(805, 431, 0.96, -0.24, () => {
      stroke("M0 1L-2 2L-3 5M1 1L2 2L3 5", DARK, 0.6);

      for (const side of [-1, 1]) {
        at(0, 0, side * (0.29 + fold * 0.68 - 0.04 * side), 0, () => {
          fill(LOWER, wash(0, 1, 7, 9, ["#ffb632", "#f26332", "#b33634"]));
          stroke(LOWER, DARK, 1.5);
          stroke("M1 1Q4 4 5 8M2 1Q5 3 9 4", DARK, 0.63);
          dot(7, 6, 0.83, LIGHT);
          dot(4.5, 7, 0.55, LIGHT);
          fill(UPPER, wash(0, -2, 10, -10, ["#ffc844", "#ff9432", "#e95826"]));
          stroke(UPPER, DARK, 1.53);
          stroke("M.7 1Q5 -3 9 -10M1 1Q4 -2 12 -5M5 -4L10 -5M3 0L10 -1", DARK, 0.71);
          fill("M6 -9Q15 -16 14 -8Q14 -6 11 -3Q11 -7 6 -9", DARK);
          dot(11, -9.5, 1.07, LIGHT);
          dot(12.4, -7, 0.69, LIGHT);
          stroke("M1 -2Q4 -8 12 -11.8", "#ffe7a7", 0.65);
        }, 1.2 - 0.2 * fold);
      }

      oval(0, 0, 1, 4.6, DARK);
      dot(0, -4, 1.22, DARK);
      stroke("M0-3Q0-6-3-7M0-3Q0-7 3-8", DARK, 0.77);
    });
  };
}
