import type { ColorMode } from "../../../shared/hooks/useColorMode.ts";
import { createBrush } from "./createBrush.ts";
import { createCatTail } from "./createCatTail.ts";
import { createGardenGuest } from "./createGardenGuest.ts";
import { createGardenLights } from "./createGardenLights.ts";
import { createPennants } from "./createPennants.ts";
import { createRipples } from "./createRipples.ts";
import { createSmoke } from "./createSmoke.ts";
import { createStars } from "./createStars.ts";
import { createSwallows } from "./createSwallows.ts";
import { PICTURE_WIDTH } from "./pictureSize.ts";

type Area = [x: number, y: number, width: number, height: number];

// The sky with the chimney, the castle's pennants, the lake with the garden, and by day the cat's
// tail, which at night lies inside the third
const MOVING_AREAS: Record<ColorMode, Area[]> = {
  day: [
    [600, 0, 613, 221],
    [743, 221, 89, 44],
    [650, 347, 310, 213],
    [1332, 416, 117, 105],
  ],
  night: [
    [600, 0, 613, 221],
    [743, 221, 89, 44],
    [650, 347, 870, 213],
  ],
};

// Draws the finished picture on the canvas and returns the function that paints what moves in it,
// `seconds` after the start. Without a canvas there's no picture either, so then it returns null.
export function createLakeside(canvas: HTMLCanvasElement, picture: HTMLImageElement, mode: ColorMode) {
  canvas.width = picture.naturalWidth;
  canvas.height = picture.naturalHeight;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) {
    return null;
  }

  context.drawImage(picture, 0, 0);
  const scale = picture.naturalWidth / PICTURE_WIDTH;

  // Kept in whole dots of the canvas, or the grain of the paper would blur where it's put back
  const stillParts = MOVING_AREAS[mode].map(([x, y, width, height]) => {
    const left = Math.floor(x * scale);
    const top = Math.floor(y * scale);
    const part = document.createElement("canvas");
    part.width = Math.ceil(width * scale) + 1;
    part.height = Math.ceil(height * scale) + 1;
    part.getContext("2d", { alpha: false })?.drawImage(picture, -left, -top);
    return { part, left, top };
  });

  // From here on, 1 is a unit of the drawing, whatever size the canvas has
  context.scale(scale, scale);
  const brush = createBrush(context);
  const always = [
    createSmoke(brush, mode),
    createPennants(brush, mode),
    createRipples(brush, mode),
    createCatTail(brush, mode, scale),
  ];
  // Back to front
  const layers =
    mode === "night"
      ? [createStars(brush), ...always, createGardenLights(brush)]
      : [createSwallows(brush), ...always, createGardenGuest(brush)];

  return function paint(seconds: number) {
    context.save();
    context.resetTransform();
    for (const { part, left, top } of stillParts) {
      context.drawImage(part, left, top);
    }
    context.restore();

    for (const draw of layers) {
      draw(seconds);
    }
  };
}
