import type { Brush } from "./createBrush.ts";

const { cos, sin } = Math;

// The middle of each light's small round through the garden
const LIGHTS = [
  [774, 491], [822, 463], [895, 508], [947, 450], [984, 522], [1001, 410], [1046, 480], [1097, 441],
  [1136, 528], [1180, 477], [1264, 449], [1292, 492], [1328, 408], [1386, 528], [1434, 472], [1480, 430],
  [1455, 377],
];

export function createGardenLights({ context, dot, glow }: Brush) {
  return function drawGardenLights(seconds: number) {
    context.save();
    LIGHTS.forEach(([x, y], index) => {
      const phase = 2.4 * index;
      const time = seconds * (0.54 + 0.05 * (index % 6));
      const lightX = x + 15 * sin(time + phase) + 6 * cos(time * 1.7 + phase * 2);
      const lightY = y + 11 * cos(time * 1.28 + phase) + 4 * sin(time * 2.3 + phase);
      const strength = (0.5 + 0.5 * sin(2.32 * time + phase)) ** 1.65;
      context.globalAlpha = 0.09 + strength * 0.9;
      glow(lightX, lightY, 10 + 6 * strength, "#ffc038be");
      glow(lightX, lightY, 4, "#ffde6bf1");
      dot(lightX, lightY, 1.12 + 0.92 * strength, "#fff8b2");
    });
    context.restore();
  };
}
