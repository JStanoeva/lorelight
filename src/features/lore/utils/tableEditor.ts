import { Plugin, Selection, TextSelection } from "@tiptap/pm/state";
import type { EditorState } from "@tiptap/pm/state";
import { cellAround, CellSelection } from "@tiptap/pm/tables";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { EditorView } from "@tiptap/pm/view";
import { Extension, getSchema, Node } from "@tiptap/react";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { isShortcut } from "../../../shared/utils/isShortcut.ts";
import { applyTableChange, getCells, getCurrentCell, getTableLook, goToCell } from "./tableCells.ts";
import { holdsCells, pasteIntoTable, toCellContent } from "./tablePaste.ts";
import { canEditText, EnterBegins, TabLeaves, TextLines } from "./textEditor.ts";
import { getTextFormats } from "./textFormats.ts";

// Of a merged cell in a pasted table, which comes apart in tablePaste.ts
const readSpan = (value: string | null) => Math.max(1, Math.min(Math.trunc(Number(value)) || 1, 1000));

const cellRules = {
  content: "paragraph+",
  addAttributes: () => ({
    colspan: { default: 1, parseHTML: (cell: HTMLElement) => readSpan(cell.getAttribute("colspan")) },
    rowspan: { default: 1, parseHTML: (cell: HTMLElement) => readSpan(cell.getAttribute("rowspan")) },
  }),
};

const TABLE_NODES = [
  Node.create({ name: "doc", topNode: true, content: "table" }),
  Table.extend({
    // The caption of a pasted table isn't a cell
    parseHTML: () => [{ tag: "table" }, { tag: "caption", ignore: true }],
    renderHTML: () => ["table", ["tbody", 0]],
    // Its keys are in TableInput
    addKeyboardShortcuts: () => ({}),
  }).configure({ View: null }),
  TableRow.extend({ content: "(tableCell | tableHeader)+" }),
  // Headings are names, like titles
  TableHeader.extend(cellRules).configure({ HTMLAttributes: { spellcheck: "false" } }),
  TableCell.extend(cellRules),
];

// What an editor makes of a new table: a row of headings and two more
export function createTableContent(rowCount = 3, columnCount = 2) {
  const rows = Array.from({ length: rowCount }, (_, row) => ({
    type: "tableRow",
    content: Array.from({ length: columnCount }, () => ({
      type: row === 0 ? "tableHeader" : "tableCell",
      content: [{ type: "paragraph" }],
    })),
  }));

  return { type: "doc", content: [{ type: "table", content: rows }] };
}

// The cell before or after the current one, in reading order
function goToNextCell(state: EditorState, step: 1 | -1) {
  const { rowCount, columnCount, row, column } = getTableLook(state);
  const next = row * columnCount + column + step;
  if (next < 0 || next >= rowCount * columnCount) return null;
  return goToCell(state.tr, Math.floor(next / columnCount), next % columnCount);
}

// Like in the design: down in the same column, and from the last row into a new one
function goDown(state: EditorState, canAddRow: boolean) {
  const look = getTableLook(state);
  const below = look.row + 1;
  if (below < look.rowCount) return goToCell(state.tr, below, look.column);
  return canAddRow ? goToCell(applyTableChange(state.tr, "addRow", look), below, look.column) : null;
}

// First the words of the cell, then all cells. Without this, a letter would replace the whole table.
function selectMore({ tr, doc, selection }: EditorState) {
  const cell = getCurrentCell({ doc, selection });
  const words = TextSelection.between(doc.resolve(cell + 1), doc.resolve(cell + (doc.nodeAt(cell)?.nodeSize ?? 2) - 1));
  if (selection instanceof TextSelection && !words.empty && !words.eq(selection)) return tr.setSelection(words);

  const cells = getCells(doc);
  return tr.setSelection(CellSelection.create(doc, cells[0], cells.at(-1)));
}

const DIRECTIONS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" } as const;

// The table library does the arrow keys, except where it goes wrong: above the first row and under the
// last one, and where the words run from right to left
function getArrowStep(view: EditorView, key: string) {
  const direction = DIRECTIONS[key as keyof typeof DIRECTIONS];
  const { doc, tr, selection } = view.state;
  const { $head } = selection;
  if (!direction || !selection.empty || !view.endOfTextblock(direction)) return undefined;

  if (direction === "up" || direction === "down") {
    const { row, rowCount } = getTableLook(view.state);
    const line = $head.index(-1);
    const isAtEdge = direction === "up" ? row === 0 && line === 0 : row === rowCount - 1 && line === $head.node(-1).childCount - 1;
    return isAtEdge ? tr : undefined;
  }

  const line = view.nodeDOM($head.before());
  if (!(line instanceof Element) || getComputedStyle(line).direction !== "rtl") return undefined;
  const isForward = direction === "left";
  const next = Selection.findFrom(doc.resolve(isForward ? $head.after() : $head.before()), isForward ? 1 : -1, true);
  return next ? tr.setSelection(next).scrollIntoView() : tr;
}

// What a key does in a table. undefined: what it does everywhere.
function getKeyStep(view: EditorView, event: KeyboardEvent) {
  const { state } = view;
  const isPlain = !event.ctrlKey && !event.metaKey && !event.altKey;

  // After the last cell the browser goes on to the next field
  if (event.key === "Tab" && isPlain) return goToNextCell(state, event.shiftKey ? -1 : 1) ?? undefined;
  if (event.key === "Enter" && isPlain && !event.shiftKey) return goDown(state, !event.repeat);
  if (isPlain && !event.shiftKey) return getArrowStep(view, event.key);
  return isShortcut(event, "a") ? selectMore(state) : undefined;
}

const TableInput = Extension.create({
  name: "tableInput",
  // Before the keys that make a new line, and before the table library
  priority: 1000,
  addProseMirrorPlugins() {
    return [
      new Plugin({
        // Words selected from one cell into another. Without this, the next letter would merge the cells.
        appendTransaction(_transactions, _before, { selection, doc, tr }) {
          const anchor = cellAround(selection.$anchor);
          const head = cellAround(selection.$head);
          if (selection instanceof CellSelection || !anchor || !head || anchor.pos === head.pos) return null;
          return tr.setSelection(CellSelection.create(doc, anchor.pos, head.pos));
        },
        props: {
          handleKeyDown(view, event) {
            const step = view.composing || event.isComposing ? undefined : getKeyStep(view, event);
            if (step) view.dispatch(step);
            return step !== undefined;
          },
          transformPasted: toCellContent,
          handlePaste(view, _event, slice) {
            const step = pasteIntoTable(view.state, slice);
            if (step) view.dispatch(step.setMeta("paste", true).setMeta("uiEvent", "paste"));
            return step !== undefined;
          },
          // Cells that are dropped between others would push them into other columns
          handleDrop: (_view, _event, slice) => holdsCells(slice),
          handleDOMEvents: {
            dragstart(view, event) {
              const isOfCells = view.state.selection instanceof CellSelection;
              if (isOfCells) event.preventDefault();
              return isOfCells;
            },
          },
        },
      }),
    ];
  },
});

// The names of empty headings, the cell with the cursor, and how many columns share the width
const TableDrawing = Extension.create({
  name: "tableDrawing",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          decorations(state) {
            const table = state.doc.child(0);
            const headings = table.child(0);
            const current = getCurrentCell(state);
            const decorations = [
              Decoration.node(0, table.nodeSize, { style: `--columns: ${headings.childCount}` }),
              Decoration.node(current, current + (state.doc.nodeAt(current)?.nodeSize ?? 0), { class: "is-current" }),
            ];

            headings.forEach((cell, offset, index) => {
              const line = cell.child(0);
              if (cell.childCount === 1 && line.content.size === 0) {
                // Behind the beginnings of the table, the row and the cell
                const start = 3 + offset;
                const name = `--placeholder: "Heading ${index + 1}"`;
                decorations.push(Decoration.node(start, start + line.nodeSize, { class: "is-empty", style: name }));
              }
            });
            return DecorationSet.create(state.doc, decorations);
          },
        },
      }),
    ];
  },
});

export const TABLE_EXTENSIONS = [
  ...getTextFormats("table"),
  ...TABLE_NODES,
  TextLines,
  TabLeaves.configure({ isUsedAtOnce: true }),
  EnterBegins,
  TableInput,
  TableDrawing,
];

const tableSchema = getSchema(TABLE_EXTENSIONS);

// The editor makes no merged cells and no rows of different lengths, so a table that has them comes
// from somewhere else. The table library would lose words of it.
export function canEditTable(content: unknown) {
  if (content === undefined || !canEditText(content, tableSchema)) {
    return false;
  }

  const rows = tableSchema.nodeFromJSON(content).child(0).children;
  return rows.every(
    ({ childCount, children }) =>
      childCount === rows[0].childCount && children.every(({ attrs }) => attrs.colspan === 1 && attrs.rowspan === 1),
  );
}
