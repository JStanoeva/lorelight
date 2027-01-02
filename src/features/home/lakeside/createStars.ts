import type { Brush } from "./createBrush.ts";

const { sin } = Math;

// x, y and size
const STARS = [
  [748, 72, 5], [1006, 63, 4], [998, 98, 6], [813, 114, 4], [1075, 92, 8], [1192, 51, 4], [728, 185, 3],
  [837, 171, 3], [873, 42, 3], [698, 126, 4], [772, 150, 3], [1131, 79, 4], [952, 117, 3], [921, 52, 2],
  [1028, 168, 4],
];

// Bright stars that twinkle, each in its own rhythm
export function createStars({ context, dot, glow, star }: Brush) {
  return function drawStars(seconds: number) {
    context.save();
    STARS.forEach(([x, y, size], index) => {
      const phase = index * 2.38;
      const bloom =
        0.5 +
        0.33 * sin(seconds * (1.56 + (index % 4) * 0.38) + phase) +
        0.17 * sin(3.21 * seconds + phase * 1.32);
      context.globalAlpha = 0.31 + 0.67 * bloom;
      glow(x, y, size * 3.1, "#ffd4848f");
      star(x, y, size * (0.66 + 0.62 * bloom), "#fff4c9");
      dot(x, y, 0.84, "#fff4bc");
    });
    context.restore();
  };
}
