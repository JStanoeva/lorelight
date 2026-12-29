import type { CSSProperties } from "react";
import type { LoreField, LoreRow } from "./loreBody.ts";

// Narrower than this and a word or a date breaks in the middle
function getSmallestWidth(field: LoreField, count: number) {
  if (count > 4) return 0;
  return field.type === "detail" && field.isDate && count < 4 ? 150 : 80;
}

// What lore-body.css needs to know about a row. Without a share for each field all are equal.
export function getRowLayout(row: LoreRow) {
  const [first] = row;
  const style: CSSProperties & Record<`--${string}`, string> = {};
  let flow: string | undefined;

  if (row.length > 1) {
    const hasShares = row.every((field) => field.share !== undefined);
    style["--columns"] = row
      .map((field) => `minmax(${getSmallestWidth(field, row.length)}px, ${hasShares ? field.share : 1}fr)`)
      .join(" ");
  } else if (first?.type === "image" && first.width < 100) {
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
