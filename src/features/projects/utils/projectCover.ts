import type { Tables } from "../../../lib/database.types.ts";
import { GENRE_COVERS, LANDSCAPE_COVERS } from "../constants/coverArt.ts";

export function getDefaultCover(genre: string | null) {
  const cover = `genre-${(genre || "none").replaceAll("_", "-")}`;
  return GENRE_COVERS.some(({ value }) => value === cover) ? cover : "genre-none";
}

const ALL_COVERS = [...GENRE_COVERS, ...LANDSCAPE_COVERS];

type CoverChoice = Pick<Tables<"projects">, "cover_art" | "genre">;

// The chosen drawing, or the genre's while nothing (or nothing known) is chosen
export function getDrawnCover({ cover_art, genre }: CoverChoice) {
  const isKnown = ALL_COVERS.some(({ value }) => value === cover_art);
  return cover_art && isKnown ? cover_art : getDefaultCover(genre);
}

// The colour and the symbol of the bookmark on a project's card
export function getRibbon(project: CoverChoice) {
  const cover = getDrawnCover(project);
  return ALL_COVERS.find(({ value }) => value === cover);
}
