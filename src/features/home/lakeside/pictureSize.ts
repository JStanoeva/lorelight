import type { ColorMode } from "../../../shared/hooks/useColorMode.ts";

// The drawing is 1520 units wide and 660 high
export const PICTURE_WIDTH = 1520;

interface Screen {
  width: number;
  pixelRatio: number;
}

// public/home has the cottage in five widths. The grain of the paper belongs to the dots of each
// file, so a phone gets the small one and a large, sharp screen the large one.
export function getPictureWidth({ width, pixelRatio }: Screen) {
  const smallest = width <= 760 ? 1 : 1.25;
  const needed = Math.ceil(((width * pixelRatio) / PICTURE_WIDTH) * 4) / 4;
  return PICTURE_WIDTH * Math.min(2, Math.max(smallest, needed));
}

export function getCottagePicture(mode: ColorMode, screen: Screen) {
  return `/home/cottage-${mode}-${getPictureWidth(screen)}.webp`;
}
