import type { ColorMode } from "../../../shared/hooks/useColorMode.ts";
import type { Brush } from "./createBrush.ts";

const { cos, sin } = Math;

// The tips of the castle's three flagpoles
const POLES = [
  { x: 815, y: 240, size: 0.74 },
  { x: 795, y: 214, size: 1.1 },
  { x: 777, y: 243, size: 0.83 },
];
const SILK = ["#812444", "#fb7663", "#b33450", "#f06a57", "#ae3551"];

// A fold starts at the pole, travels along the silk and lifts its forked ends
export function createPennants({ fill, stroke, wash, at, star }: Brush, mode: ColorMode) {
  const hem = mode === "night" ? "#ff9b72" : "#9d4246";

  return function drawPennants(seconds: number) {
    POLES.forEach(({ x, y, size }, index) => {
      const drift = 1.84 * seconds - 0.78 * index + 0.33 * sin(0.89 * seconds - 0.32 * index);
      const reach = 18.9 + 0.74 * sin(drift);

      // How far the upper or lower edge hangs; part is 0 at the pole and 1 at the end
      function getEdge(part: number, isLower: boolean) {
        const wave = drift - part * 5;
        const sway =
          part * (1.9 * sin(wave) + 0.68 * sin(wave * 1.93 + 0.8) + 0.94 * cos(0.96 * seconds - index * 0.25));
        return sway + (isLower ? 5.36 - 0.61 * part - 0.45 * part * cos(wave) : 0.38 * part);
      }

      at(x, y, size, 0, () => {
        const silk = new Path2D();
        silk.moveTo(0, 0);
        for (let step = 1; step <= 12; step += 1) {
          silk.lineTo((-reach * step) / 12, getEdge(step / 12, false));
        }
        silk.lineTo(-reach * 0.77, getEdge(0.77, false) + 2.4);
        for (let step = 12; step >= 0; step -= 1) {
          silk.lineTo((-reach * step) / 12, getEdge(step / 12, true));
        }
        silk.closePath();

        fill(silk, wash(0, 0, -reach + 2.4 * cos(drift), 0, SILK));
        stroke(silk, hem, 0.4);
        stroke("M-1.6 .2L-1.6 4.7", "#ecc078", 0.78);
        star(-4.2, 2.4 + getEdge(0.23, false), 1.6, "#fff4bc");
      });
    });
  };
}
