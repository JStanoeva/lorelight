import { DEFAULT_STAR_COLOR, STAR_COLORS } from "../constants/starColors.ts";

const FALLBACK_STAR_COLOR = STAR_COLORS.find((color) => color.value === DEFAULT_STAR_COLOR) ?? STAR_COLORS[0];

export function getStarColor(value: string | null | undefined) {
  return STAR_COLORS.find((color) => color.value === value) ?? FALLBACK_STAR_COLOR;
}
