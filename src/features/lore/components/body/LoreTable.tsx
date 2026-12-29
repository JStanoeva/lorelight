import type { LinkedLoreById } from "../../utils/linkedLore.ts";
import type { TableCell } from "../../utils/loreBody.ts";
import RichText from "./RichText.tsx";

interface LoreTableProps {
  rows: TableCell[][];
  linkedLore: LinkedLoreById;
}

export default function LoreTable({ rows, linkedLore }: LoreTableProps) {
  // A first row of headings names the columns. Any other heading names its row.
  const hasColumnHeadings = rows[0].every((cell) => cell.isHeading);
  const columnCount = Math.max(...rows.map((cells) => cells.reduce((sum, cell) => sum + cell.columns, 0)));

  return (
    // A wide table scrolls inside its frame. It can be reached with Tab, so the arrow keys can move it.
    <div role="region" aria-label="Table" tabIndex={0} className="lore-table">
      <table style={{ minWidth: `calc(${columnCount} * var(--smallest-column))` }}>
        <tbody>
          {rows.map((cells, rowIndex) => (
            <tr key={rowIndex}>
              {cells.map((cell, index) => {
                const Cell = cell.isHeading ? "th" : "td";
                return (
                  <Cell
                    key={index}
                    scope={cell.isHeading ? (hasColumnHeadings && rowIndex === 0 ? "col" : "row") : undefined}
                    colSpan={cell.columns}
                    rowSpan={cell.rows}
                  >
                    <RichText blocks={cell.blocks} linkedLore={linkedLore} />
                  </Cell>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
