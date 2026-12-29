import type { CSSProperties } from "react";
import { readNumber } from "./readJson.ts";
import type { JsonObject } from "./readJson.ts";

export const PICTURE_WIDTH_MIN = 22;

export interface PicturePlace {
  // Its share of the page
  width: number;
  // The text flows around it
  side?: "start" | "end";
  // Where it stands without text beside it
  place: "start" | "center" | "end";
}

// What the layout of a field depends on, the same while it's read and while it's written
export interface FieldLayout extends Partial<PicturePlace> {
  type: string;
  isDate?: boolean;
  share?: number;
}

export function getPictureWidth(field: JsonObject) {
  return readNumber(field.width, PICTURE_WIDTH_MIN, 100) ?? 100;
}

// Narrower than this and a word or a date breaks in the middle
function getSmallestWidth(field: FieldLayout, count: number) {
  if (count > 4) return 0;
  return field.type === "detail" && field.isDate && count < 4 ? 150 : 80;
}

// What lore-body.css needs to know about a row. Without a share for each field all are equal.
export function getRowLayout(row: FieldLayout[]) {
  const [first] = row;
  const style: CSSProperties & Record<`--${string}`, string> = {};
  let flow: string | undefined;

  if (row.length > 1) {
    const hasShares = row.every((field) => field.share !== undefined);
    style["--columns"] = row
      .map((field) => `minmax(${getSmallestWidth(field, row.length)}px, ${hasShares ? field.share : 1}fr)`)
      .join(" ");
  } else if (first?.type === "image" && first.width !== undefined && first.width < 100) {
    style["--picture-width"] = `${first.width}%`;
    // Beside a wide picture there's no room for a readable line
    flow = first.side && first.width <= 75 ? `beside-${first.side}` : `alone-${first.side ?? first.place}`;
  }

  return {
    style,
    flow,
    isText: row.length === 1 && first?.type === "text",
    isDetails: row.every((field) => field.type === "detail"),
  };
}
