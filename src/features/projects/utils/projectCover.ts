import type { Tables } from "../../../lib/database.types.ts";
import { GENRE_COVERS, LANDSCAPE_COVERS } from "../constants/coverArt.ts";

export function getDefaultCover(genre: string | null) {
  const cover = `genre-${(genre || "none").replaceAll("_", "-")}`;
  return GENRE_COVERS.some(({ value }) => value === cover) ? cover : "genre-none";
}

// The chosen drawing, or the genre's while nothing (or nothing known) is chosen
export function getDrawnCover({ cover_art, genre }: Pick<Tables<"projects">, "cover_art" | "genre">) {
  const isKnown = [...GENRE_COVERS, ...LANDSCAPE_COVERS].some(({ value }) => value === cover_art);
  return cover_art && isKnown ? cover_art : getDefaultCover(genre);
}
