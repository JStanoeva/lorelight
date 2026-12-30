import { Fragment, Slice } from "@tiptap/pm/model";
import type { Node as TextNode } from "@tiptap/pm/model";
import type { EditorState } from "@tiptap/pm/state";
import { CellSelection } from "@tiptap/pm/tables";
import { isBlank } from "../../../shared/utils/cleanText.ts";
import { getSelectedRect, goToCell } from "./tableCells.ts";

// The words of each cell, row by row
type Grid = (Fragment | undefined)[][];

const isRow = (node: TextNode) => node.type.name === "tableRow";
const isCell = (node: TextNode) => ["tableCell", "tableHeader"].includes(node.type.name);
const isTablePart = (node: TextNode) => node.type.name === "table" || isRow(node) || isCell(node);

// Null: there are words beside the cells. An empty line after a table doesn't count, Word copies one.
function readRows({ content }: Fragment): TextNode[][] | null {
  const parts = content.filter((node) => isTablePart(node) || !isBlank(node.textContent));
  if (parts.length === 1 && parts[0].type.name === "table") return readRows(parts[0].content);
  if (parts.length === 0) return null;
  if (parts.every(isRow)) return parts.map((row) => [...row.children]);
  return parts.every(isCell) ? [parts] : null;
}

// Merged cells come apart: the first one keeps the words, and the others are empty. A page may say
// that a cell is 1,000 columns wide, so only columns in which some cell begins are made.
function toGrid(rows: TextNode[][]): Grid {
  // By their column
  const grid = rows.map(() => new Map<number, Fragment>());
  // The columns that a cell further up reaches down to
  const taken = rows.map(() => new Set<number>());

  rows.forEach((cells, row) => {
    let column = 0;
    for (const { attrs, content } of cells) {
      while (taken[row].has(column)) column += 1;
      grid[row].set(column, content);
      const columns = Array.from({ length: attrs.colspan }, (_, index) => column + index);
      taken.slice(row + 1, row + attrs.rowspan).forEach((below) => columns.forEach((index) => below.add(index)));
      column += attrs.colspan;
    }
  });

  const columns = [...new Set(grid.flatMap((cells) => [...cells.keys()]))].sort((a, b) => a - b);
  return grid.map((cells) => columns.map((column) => cells.get(column)));
}

// Null when it isn't more than one cell
function readGrid(content: Fragment) {
  const rows = readRows(content);
  const grid = rows && toGrid(rows);
  return grid && grid.length * grid[0].length > 1 ? grid : null;
}

// The lines of anything, one after the other
function getLines(content: Fragment): TextNode[] {
  const lines: TextNode[] = [];
  let words: TextNode[] = [];

  function endLine() {
    if (words.length > 0) lines.push(words[0].type.schema.nodes.paragraph.create(null, words));
    words = [];
  }

  content.forEach((node) => {
    if (node.isInline) {
      words.push(node);
      return;
    }
    endLine();
    lines.push(...(node.isTextblock ? [node] : getLines(node.content)));
  });
  endLine();
  return lines;
}

// Before something is pasted or dropped: a single cell, or a table with words beside it, becomes lines.
// They stay together in the cell where they're put.
export function toCellContent(slice: Slice) {
  if (!slice.content.content.some(isTablePart) || readGrid(slice.content)) return slice;
  const lines = getLines(slice.content);
  return lines.length > 0 ? new Slice(Fragment.from(lines), 1, 1) : Slice.empty;
}

export const holdsCells = ({ content }: Slice) => content.content.some(isTablePart);

// Over the cells that are there, from the first selected one on. The table grows where it has to.
function putCells(state: EditorState, grid: Grid) {
  const { doc, schema, tr } = state;
  const { table: tableType, tableRow, tableCell, paragraph } = schema.nodes;
  const table = doc.child(0);
  const { top, left, bottom, right } = getSelectedRect(state);

  // Twice as many selected cells get everything twice
  const isRepeated = (bottom - top) % grid.length === 0 && (right - left) % grid[0].length === 0;
  const end = {
    row: isRepeated ? bottom : top + grid.length,
    column: isRepeated ? right : left + grid[0].length,
  };
  const rowCount = Math.max(table.childCount, end.row);
  const columnCount = Math.max(table.child(0).childCount, end.column);

  const rows = Array.from({ length: rowCount }, (_, row) => {
    const oldRow = table.maybeChild(row);
    const cells = Array.from({ length: columnCount }, (_, column) => {
      const oldCell = oldRow?.maybeChild(column);
      const isCovered = row >= top && row < end.row && column >= left && column < end.column;
      if (oldCell && !isCovered) return oldCell;

      const words = isCovered ? grid[(row - top) % grid.length][(column - left) % grid[0].length] : undefined;
      // A heading stays one
      const type = oldCell?.type ?? oldRow?.firstChild?.type ?? tableCell;
      return type.create(null, words ?? paragraph.create());
    });
    return tableRow.create(null, cells);
  });

  tr.replaceWith(0, doc.content.size, tableType.create(table.attrs, rows));
  return goToCell(tr, end.row - 1, end.column - 1);
}

// Undefined: what pasting does in every text
export function pasteIntoTable(state: EditorState, slice: Slice) {
  const grid = readGrid(slice.content);
  if (grid) return putCells(state, grid);
  if (!(state.selection instanceof CellSelection)) return undefined;

  // The same words into each selected cell. A picture has none, and changes nothing.
  const lines = getLines(slice.content);
  return lines.length > 0 ? putCells(state, [[Fragment.from(lines)]]) : state.tr;
}
