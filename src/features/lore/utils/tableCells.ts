import type { Node as TextNode } from "@tiptap/pm/model";
import { Selection } from "@tiptap/pm/state";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { addColumn, addRow, cellAround, CellSelection, removeColumn, removeRow, TableMap } from "@tiptap/pm/tables";
import type { Editor } from "@tiptap/react";
import { asOwnStep } from "./wordSteps.ts";

// The editor of a table holds that table and nothing else, so its own content starts at 1. Its rows
// all have the same length, and no cell is merged with another one.
const TABLE_START = 1;

type CurrentState = Pick<EditorState, "selection" | "doc">;

// Where the cursor stands. Row 0 has the headings.
export interface TableLook {
  rowCount: number;
  columnCount: number;
  row: number;
  column: number;
}

export function getCurrentCell({ selection, doc }: CurrentState) {
  const $cell = selection instanceof CellSelection ? selection.$headCell : cellAround(selection.$head);
  return $cell?.pos ?? doc.resolve(TABLE_START + 1).pos;
}

export function getTableLook(state: CurrentState): TableLook {
  const map = TableMap.get(state.doc.child(0));
  const { top, left } = map.findCell(getCurrentCell(state) - TABLE_START);
  return { rowCount: map.height, columnCount: map.width, row: top, column: left };
}

// The first row and column of the selected cells, and the ones after the last
export function getSelectedRect(state: CurrentState) {
  const { selection, doc } = state;
  const map = TableMap.get(doc.child(0));
  const cell = getCurrentCell(state);
  const anchor = selection instanceof CellSelection ? selection.$anchorCell.pos : cell;
  return map.rectBetween(anchor - TABLE_START, cell - TABLE_START);
}

// In reading order
export function getCells(doc: TextNode) {
  return TableMap.get(doc.child(0)).map.map((position) => position + TABLE_START);
}

// Writing goes on after the words of that cell
export function goToCell(tr: Transaction, row: number, column: number) {
  const cell = getCells(tr.doc)[row * tr.doc.child(0).child(0).childCount + column];
  const end = tr.doc.resolve(cell + (tr.doc.nodeAt(cell)?.nodeSize ?? 0) - 1);
  return tr.setSelection(Selection.near(end, -1)).scrollIntoView();
}

export type TableChange = "addRow" | "addColumn" | "insertRow" | "insertColumn" | "deleteRow" | "deleteColumn";

export function applyTableChange(tr: Transaction, change: TableChange, look: TableLook) {
  const table = tr.doc.child(0);
  const { rowCount, columnCount, row, column } = look;
  const rect = { map: TableMap.get(table), table, tableStart: TABLE_START, top: row, bottom: row + 1, left: column, right: column + 1 };

  switch (change) {
    case "addRow":
      return goToCell(addRow(tr, rect, rowCount), rowCount, 0);
    case "addColumn":
      return goToCell(addColumn(tr, rect, columnCount), 0, columnCount);
    case "insertRow":
      return goToCell(addRow(tr, rect, row + 1), row + 1, column);
    case "insertColumn":
      return goToCell(addColumn(tr, rect, column + 1), row, column + 1);
    case "deleteRow":
      removeRow(tr, rect, row);
      return goToCell(tr, Math.min(row, rowCount - 2), column);
    case "deleteColumn":
      removeColumn(tr, rect, column);
      return goToCell(tr, row, Math.min(column, columnCount - 2));
  }
}

export function canDeleteRow({ row, rowCount }: TableLook) {
  return row > 0 && rowCount > 2;
}

export function canDeleteColumn({ columnCount }: TableLook) {
  return columnCount > 1;
}

export function changeTable(editor: Editor, change: TableChange) {
  editor.commands.command(({ tr }) => {
    applyTableChange(asOwnStep(tr), change, getTableLook(tr));
    return true;
  });
}
