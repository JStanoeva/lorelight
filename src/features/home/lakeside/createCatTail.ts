import type { ColorMode } from "../../../shared/hooks/useColorMode.ts";
import type { Brush, Paint } from "./createBrush.ts";

const { atan2, cos, floor, sin, PI } = Math;

const COLORS = {
  day: { coat: "#211d32", seal: "#4d3546", nap: "#775069", rim: "#ffcd82", russet: "#ab5e42" },
  night: { coat: "#121124", seal: "#322039", nap: "#5c3a5a", rim: "#ffb56a", russet: "#854146" },
};

const LAST = 48;
const TIP_RADIUS = 3.12;
// The direction of the tail at rest, from the root to the tip: a relaxed J
const REST_ANGLES = [
  1.33, 1.26, 1.31, 1.46, 1.58, 1.67, 1.72, 1.73, 1.63, 1.48, 1.27, 1, 0.61, 0.21, -0.21, -0.61, -1.08,
];

// Tufts from the tip back to the root: start, length, side (-1 is the lit one), how far it stands out
const TUFTS: [number, number, 1 | -1, number][] = [
  [42, 6, -1, 1.08], [36, 7, -1, 1.18], [29, 8, -1, 1.04], [24, 6, -1, 1.35], [17, 8, -1, 1.16],
  [11, 7, -1, 1.33], [5, 7, -1, 1.07], [1, 5, -1, 1.19], [40, 7, 1, 1.13], [33, 7, 1, 1.09],
  [26, 8, 1, 1.14], [21, 6, 1, 1.32], [15, 7, 1, 1.09], [7, 9, 1, 1.29], [2, 6, 1, 1.1],
];

interface SpinePoint {
  x: number;
  y: number;
  // From the middle of the tail to its edge
  edgeX: number;
  edgeY: number;
}

// The same paper grain as in the finished picture
function paintGrain(context: CanvasRenderingContext2D, mode: ColorMode, pictureScale: number): Paint {
  const tile = document.createElement("canvas");
  tile.width = 64;
  tile.height = 64;
  const tileContext = tile.getContext("2d");
  if (!tileContext) {
    return "transparent";
  }

  const pixels = tileContext.createImageData(64, 64);
  let state = 1404;
  for (let index = 0; index < pixels.data.length; index += 4) {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    const grain = (state >> 27) * 0.66 + 0.5;
    if (grain > 0) {
      pixels.data.fill(255, index, index + 3);
    }
    pixels.data[index + 3] = grain > 0 ? grain * 1.22 : -grain * (mode === "night" ? 9 : 6);
  }
  tileContext.putImageData(pixels, 0, 0);

  const pattern = context.createPattern(tile, "repeat");
  // One grain is one dot of the canvas, however large the canvas is
  pattern?.setTransform(new DOMMatrix().scale(1 / pictureScale));
  return pattern ?? "transparent";
}

// One swish: out, back and a little further, then still again
function curl(part: number) {
  return part > 0 && part < 1 ? sin(part * 4 * PI) * sin(PI * part) ** 2 : 0;
}

function getSpine(seconds: number) {
  const phase = seconds % 17;
  const spine: SpinePoint[] = [];
  let x = 1364;
  let y = 445.5;

  for (let index = 0; index <= LAST; index += 1) {
    const part = index / LAST;
    const step = floor(index / 3);
    const rest = REST_ANGLES[step];
    const nextRest = REST_ANGLES[step + 1] ?? rest;
    // The bend travels down the tail with a small delay, while the root stays in place
    const sweep = curl((phase - 0.35 - part * 0.54) / 3.48) - 0.78 * curl((phase - 9.08 - part * 0.49) / 3);
    const angle = rest + (nextRest - rest) * (index / 3 - step) + sweep * (0.66 * sin(PI * part) + 0.24 * part);
    const radius = 6.42 + 0.86 * sin(PI * part) - 1.21 * part - 2.09 * part * part;

    spine.push({ x, y, edgeX: radius * sin(angle), edgeY: -radius * cos(angle) });
    x += 1.22 * cos(angle);
    y += 1.22 * sin(angle);
  }

  return spine;
}

// The tail of the cat on the fence. The finished picture shows the cat without it.
export function createCatTail({ context, fill, stroke, at }: Brush, mode: ColorMode, pictureScale: number) {
  const { coat, seal, nap, rim, russet } = COLORS[mode];
  const grain = paintGrain(context, mode, pictureScale);

  return function drawCatTail(seconds: number) {
    const spine = getSpine(seconds);

    // index runs along the tail, across goes from one edge (-1) to the other (1)
    function getPoint(index: number, across: number) {
      const { x, y, edgeX, edgeY } = spine[index];
      return [x + edgeX * across, y + edgeY * across] as const;
    }

    function lineTo(path: Path2D, index: number, across: number) {
      path.lineTo(...getPoint(index, across));
    }

    function curveTo(path: Path2D, index: number, across: number, bendIndex: number, bendAcross: number) {
      path.quadraticCurveTo(...getPoint(bendIndex, bendAcross), ...getPoint(index, across));
    }

    function getBand(from: number, to: number, start: number, end: number) {
      const band = new Path2D();
      for (let index = start; index <= end; index += 1) {
        lineTo(band, index, from);
      }
      for (let index = end; index >= start; index -= 1) {
        lineTo(band, index, to);
      }
      band.closePath();
      return band;
    }

    function drawTuft(start: number, length: number, side: 1 | -1, lift: number) {
      const end = start + length;
      const middle = start + floor(length / 2);
      const isLit = side < 0;
      const standsOut = lift > 1.17;

      const tuft = new Path2D();
      lineTo(tuft, start, 0.53 * side);
      curveTo(tuft, end, lift * side, middle, 0.9 * side);
      curveTo(tuft, end - 2, 0.94 * side, end - 1, 1.04 * side);
      lineTo(tuft, end - 1, 0.55 * side);
      curveTo(tuft, start, 0.04 * side, middle, 0.34 * side);
      fill(tuft, isLit ? seal : coat);
      if (isLit) {
        fill(tuft, `${russet}44`);
      }

      const light = new Path2D();
      for (let step = 0; step <= length; step += 1) {
        const part = step / length;
        lineTo(light, start + step, side * (0.91 + 0.1 * sin(PI * part) + (lift - 1) * part ** 4));
      }
      if (standsOut) {
        curveTo(light, end - 2, 0.8 * side, end - 1, 0.88 * side);
      }
      stroke(light, isLit ? rim : nap, isLit ? 1.11 : 0.86);

      if (!isLit && standsOut) {
        const glint = new Path2D();
        lineTo(glint, end - 2, 1.02);
        curveTo(glint, end, lift, end - 1, 1.06);
        stroke(glint, `${rim}90`, 0.7);
      }

      const strand = new Path2D();
      lineTo(strand, start, 0.13 * side);
      curveTo(strand, end - 2, 0.72 * side, middle, 0.65 * side);
      stroke(strand, isLit ? `${nap}bd` : `${seal}8a`, 0.8);
    }

    const tip = spine[LAST];
    const tail = getBand(1, -1, 0, LAST);
    tail.moveTo(1370.42, 445.5);
    tail.arc(1364, 445.5, 6.42, 0, 2 * PI);
    tail.moveTo(tip.x + TIP_RADIUS, tip.y);
    tail.arc(tip.x, tip.y, TIP_RADIUS, 0, 2 * PI);

    fill(tail, coat);
    fill(getBand(-1, -0.28, 0, LAST), seal);
    fill(getBand(-1, -0.68, 0, LAST), nap);
    fill(getBand(0.79, 1, 1, LAST - 1), `${seal}aa`);
    TUFTS.forEach((tuft) => drawTuft(...tuft));

    for (const index of [35, 23, 15, 4]) {
      const stripe = new Path2D();
      lineTo(stripe, index, -0.83);
      curveTo(stripe, index + 5, 0.67, index + 5, -0.33);
      lineTo(stripe, index + 4, 0.28);
      lineTo(stripe, index + 6, 0.35);
      curveTo(stripe, index, -0.83, index + 5, -0.78);
      fill(stripe, `${seal}98`);
    }

    // Fur over the place where the tail begins
    fill(
      "M1358 450Q1355 444 1359 441L1358 443Q1361 439 1365 439L1362 441Q1369 439 1371 445Q1367 442 1364 443L1366 444Q1360 443 1358 450Z",
      seal,
    );
    stroke("M1358 448Q1356 444 1360 441L1359 443Q1361 441 1364 440M1360 447L1362 444", nap, 1.04);
    stroke("M1358 446L1359 443M1359 447L1360 445", `${rim}ab`, 0.74);

    at(tip.x, tip.y, 1, atan2(tip.edgeY, tip.edgeX), () => {
      fill("M-3-3Q-3 2-1 4L-1.3 2.7Q3 4.2 3 0L2 1.5L2-2Z", seal);
      stroke("M-3-2Q-3 2-1 3.8L-1.3 2.7Q2 4.1 3 0", rim, 1);
      stroke("M-1-2Q-1 1 1 1", nap, 0.76);
    });
    fill(tail, grain);
  };
}
