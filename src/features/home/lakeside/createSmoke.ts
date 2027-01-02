import type { ColorMode } from "../../../shared/hooks/useColorMode.ts";
import type { Brush } from "./createBrush.ts";
import { createDice } from "./createDice.ts";

const { cos, sin, PI } = Math;
const PUFF_SIZE = 96;
const DICE_START = 2027207848;

// One soft puff, painted once. Every wisp is this picture, turned and stretched.
function paintPuff(mode: ColorMode) {
  const canvas = document.createElement("canvas");
  canvas.width = PUFF_SIZE;
  canvas.height = PUFF_SIZE;
  const context = canvas.getContext("2d");

  function addMist(x: number, y: number, radius: number, color: string, alpha: string) {
    if (!context) {
      return;
    }

    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color + alpha);
    gradient.addColorStop(0.42, `${color}ab`);
    gradient.addColorStop(1, `${color}00`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, PUFF_SIZE, PUFF_SIZE);
  }

  addMist(46, 57, 38, mode === "night" ? "#d8cce1" : "#83667c", mode === "night" ? "c4" : "af");
  addMist(66, 41, 29, "#fceddc", "df");
  addMist(34, 40, 33, "#fff7ea", "ff");
  return canvas;
}

// Smoke from the two chimney pots. A wisp rises, grows and fades, then starts again.
export function createSmoke({ context }: Brush, mode: ColorMode) {
  const puff = paintPuff(mode);
  const dice = createDice(DICE_START);
  const wisps = Array.from({ length: 85 }, (_, index) => ({
    age: (index + dice.between(0, 0.85)) / 85,
    offset: dice.between(-1, 1),
    size: dice.between(0.76, 1.3),
    turn: dice.between(0, 2 * PI),
  }));

  return function drawSmoke(seconds: number) {
    context.save();
    context.beginPath();
    context.rect(905, 0, 231, 149);
    context.clip();

    wisps.forEach((wisp, index) => {
      // 0 at the chimney, 1 when it has faded
      const rise = (wisp.age + seconds * 0.185) % 1;
      const isBackPot = index % 3 === 0;
      const x =
        (isBackPot ? 1088 : 1074) -
        113 * rise ** 1.64 +
        rise * (8 * wisp.offset + 11 * sin(8 * rise - 1.6 * seconds)) +
        9 * sin(13 * rise - 2.38 * seconds) * Math.min(rise * 3, 1);
      const y =
        150 - 112 * rise * (1.56 - 0.56 * rise) + rise * (7 * wisp.offset + 8 * cos(9 * rise - 1.56 * seconds));
      const swell = 0.78 + 0.22 * cos(8 * PI * wisp.age);
      const size = (7 + 34 * rise) * wisp.size * (0.74 + 0.36 * swell);

      context.save();
      context.globalAlpha = (isBackPot ? 0.14 : 0.21) * swell * Math.min(1, 18 * rise) * (1 - rise) ** 1.4;
      context.translate(x, y);
      context.rotate(0.4 + 0.37 * sin(seconds + wisp.turn) + 0.39 * sin(13 * rise - seconds * 2));
      context.drawImage(puff, -1.25 * size, -size, size * 2.5, size * 2);
      context.restore();
    });

    context.restore();
  };
}
