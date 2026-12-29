import { memo } from "react";
import type { LinkedLoreById } from "../../utils/linkedLore.ts";
import type { LoreRow } from "../../utils/loreBody.ts";
import { getRowLayout } from "../../utils/rowLayout.ts";
import LoreFieldView from "./LoreFieldView.tsx";
import "../../styles/lore-body.css";

interface LoreBodyProps {
  rows: LoreRow[];
  // Of the whole entry: which side fields beside each other begin on
  dir?: "ltr" | "rtl";
  linkedLore: LinkedLoreById;
}

// memo: a text can be 50,000 characters long, and the page around it changes with every move of a
// dragged row in the sidebar
export default memo(function LoreBody({ rows, dir, linkedLore }: LoreBodyProps) {
  return (
    <div className="lore-body" dir={dir}>
      {rows.map((row, index) => {
        const { style, flow, isText, isDetails } = getRowLayout(row);

        return (
          <div
            key={index}
            className={`lore-row ${isText ? "is-text" : ""} ${isDetails ? "is-details" : ""}`}
            data-flow={flow}
            style={style}
          >
            {row.map((field, fieldIndex) => (
              <LoreFieldView key={fieldIndex} field={field} linkedLore={linkedLore} />
            ))}
          </div>
        );
      })}
    </div>
  );
});
