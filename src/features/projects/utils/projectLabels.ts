import { PROJECT_GENRES } from "../constants/genres.ts";
import { PROJECT_FORMATS } from "../constants/projectFormats.ts";

// An unknown value gets no label instead of a raw slug
export function getFormatLabel(value: string) {
  return PROJECT_FORMATS.find((format) => format.value === value)?.label ?? null;
}

export function getGenreLabel(value: string | null) {
  return PROJECT_GENRES.find((genre) => genre.value === value)?.label ?? null;
}
