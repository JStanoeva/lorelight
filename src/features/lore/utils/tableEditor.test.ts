import { EditorState, TextSelection } from "@tiptap/pm/state";
import { CellSelection, TableMap } from "@tiptap/pm/tables";
import { Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import { describe, expect, it } from "vitest";
import { clearFormats, getTextLook, setLineAlign } from "./formatText.ts";
import { canDeleteColumn, canDeleteRow, changeTable, getTableLook } from "./tableCells.ts";
import { canEditTable, createTableContent, TABLE_EXTENSIONS } from "./tableEditor.ts";
import { toContent } from "./textEditor.ts";

const paragraph = (words: string) => ({ type: "paragraph", ...(words && { content: [{ type: "text", text: words }] }) });

// The first row has the headings
function makeTable(...rows: string[][]) {
  const content = rows.map((cells, index) => ({
    type: "tableRow",
    content: cells.map((words) => ({ type: index === 0 ? "tableHeader" : "tableCell", content: [paragraph(words)] })),
  }));
  return { type: "doc", content: [{ type: "table", content }] };
}

// An editor without a page
const open = (content: JSONContent) => new Editor({ element: null, extensions: TABLE_EXTENSIONS, content });
const read = (editor: Editor) => toContent(editor.getJSON());

function getCell(editor: Editor, row: number, column: number) {
  const map = TableMap.get(editor.state.doc.child(0));
  return map.map[row * map.width + column] + 1;
}

const goTo = (editor: Editor, row: number, column: number) => editor.commands.setTextSelection(getCell(editor, row, column) + 2);

function selectCells(editor: Editor, from: [number, number], to: [number, number]) {
  const cells = CellSelection.create(editor.state.doc, getCell(editor, ...from), getCell(editor, ...to));
  editor.view.dispatch(editor.state.tr.setSelection(cells));
}

const crew = makeTable(["Name", "Ship"], ["Iria", "Gull"], ["Tam", "Tern"]);

describe("a new table", () => {
  it("is stored just as its editor writes it", () => {
    const content = createTableContent();

    expect(content).toEqual(makeTable(["", ""], ["", ""], ["", ""]));
    expect(canEditTable(content)).toBe(true);
    expect(read(open(content))).toEqual(content);
  });
});

describe("canEditTable", () => {
  it("is true for formats and mentions in its cells", () => {
    const mention = { type: "mention", attrs: { kind: "lore", id: "7d0a", label: "Iria" }, marks: [{ type: "bold" }] };
    const heading = { type: "tableHeader", content: [{ type: "paragraph", content: [mention] }] };
    const cell = { type: "tableCell", content: [paragraph("One"), paragraph("")] };
    const table = { type: "table", content: [heading, cell].map((only) => ({ type: "tableRow", content: [only] })) };

    expect(canEditTable({ type: "doc", content: [table] })).toBe(true);
    expect(read(open({ type: "doc", content: [table] }))).toEqual({ type: "doc", content: [table] });
  });

  it("is false for what would be lost, filled up or merged", () => {
    const list = { type: "bulletList", content: [{ type: "listItem", content: [paragraph("One")] }] };
    const cell = (...content: object[]) => ({ type: "tableCell", content });
    const table = (...content: object[]) => ({ type: "doc", content: [{ type: "table", content }] });
    const row = (...content: object[]) => ({ type: "tableRow", content });

    expect(canEditTable(table(row(cell(list))))).toBe(false);
    expect(canEditTable(table(row(cell(paragraph("One")), cell(paragraph("Two"))), row(cell(paragraph("Three")))))).toBe(false);
    expect(canEditTable(table(row({ ...cell(paragraph("Both")), attrs: { colspan: 2 } }), row(cell(paragraph("One")), cell(paragraph("Two")))))).toBe(false);
    expect(canEditTable({ type: "doc", content: [...table(row(cell(paragraph("One")))).content, paragraph("After")] })).toBe(false);
    expect(canEditTable({ type: "doc", content: [paragraph("One")] })).toBe(false);
    expect(canEditTable(table(row({ ...cell(paragraph("One")), attrs: { colspan: 99999999, rowspan: -4 } })))).toBe(false);
    expect(canEditTable(null)).toBe(false);
    expect(canEditTable(undefined)).toBe(false);
  });
});

describe("changeTable", () => {
  it("adds a row or a column at the end and goes there", () => {
    const editor = open(crew);

    changeTable(editor, "addRow");
    expect(getTableLook(editor.state)).toEqual({ rowCount: 4, columnCount: 2, row: 3, column: 0 });
    changeTable(editor, "addColumn");
    expect(getTableLook(editor.state)).toEqual({ rowCount: 4, columnCount: 3, row: 0, column: 2 });
    expect(read(editor)).toEqual(makeTable(["Name", "Ship", ""], ["Iria", "Gull", ""], ["Tam", "Tern", ""], ["", "", ""]));
  });

  it("inserts them beside the cell with the cursor", () => {
    const editor = open(crew);

    goTo(editor, 0, 1);
    changeTable(editor, "insertRow");
    expect(getTableLook(editor.state)).toMatchObject({ row: 1, column: 1 });
    goTo(editor, 2, 0);
    changeTable(editor, "insertColumn");
    expect(getTableLook(editor.state)).toMatchObject({ row: 2, column: 1 });
    expect(read(editor)).toEqual(makeTable(["Name", "", "Ship"], ["", "", ""], ["Iria", "", "Gull"], ["Tam", "", "Tern"]));
  });

  it("deletes the row or the column of the cursor", () => {
    const editor = open(crew);

    goTo(editor, 2, 1);
    changeTable(editor, "deleteRow");
    expect(read(editor)).toEqual(makeTable(["Name", "Ship"], ["Iria", "Gull"]));
    expect(getTableLook(editor.state)).toMatchObject({ row: 1, column: 1 });

    changeTable(editor, "deleteColumn");
    expect(read(editor)).toEqual(makeTable(["Name"], ["Iria"]));
    expect(getTableLook(editor.state)).toMatchObject({ row: 1, column: 0 });
  });

  it("never deletes the headings, the last row under them or the last column", () => {
    expect(canDeleteRow({ rowCount: 3, columnCount: 2, row: 0, column: 0 })).toBe(false);
    expect(canDeleteRow({ rowCount: 2, columnCount: 2, row: 1, column: 0 })).toBe(false);
    expect(canDeleteRow({ rowCount: 3, columnCount: 2, row: 1, column: 0 })).toBe(true);
    expect(canDeleteColumn({ rowCount: 3, columnCount: 1, row: 1, column: 0 })).toBe(false);
  });
});

describe("several selected cells", () => {
  it("are formatted together, and the other ones aren't", () => {
    const editor = open(crew);

    selectCells(editor, [1, 1], [2, 1]);
    setLineAlign(editor, "center");
    editor.commands.toggleBold();
    expect(getTextLook(editor)).toMatchObject({ align: "center", isBold: true, hasWords: true });

    const centered = (words: string) => ({
      type: "paragraph",
      attrs: { textAlign: "center" },
      content: [{ type: "text", text: words, marks: [{ type: "bold" }] }],
    });
    const [table] = read(editor).content ?? [];
    const cells = table.content?.map((row) => row.content?.map((cell) => cell.content?.[0]));
    expect(cells).toEqual([
      [paragraph("Name"), paragraph("Ship")],
      [paragraph("Iria"), centered("Gull")],
      [paragraph("Tam"), centered("Tern")],
    ]);

    clearFormats(editor);
    expect(read(editor)).toEqual(crew);
  });
});

describe("words selected from one cell into another", () => {
  it("become selected cells, so a letter merges none of them", () => {
    const editor = open(crew);
    // Only a state with its plugins corrects the selection
    const state = EditorState.create({ doc: editor.state.doc, plugins: editor.extensionManager.plugins });
    const words = TextSelection.create(state.doc, getCell(editor, 1, 0) + 4, getCell(editor, 2, 1) + 3);

    const selected = state.apply(state.tr.setSelection(words));
    expect(selected.selection).toBeInstanceOf(CellSelection);
    const written = selected.apply(selected.tr.insertText("Osw"));
    expect(toContent(written.doc.toJSON())).toEqual(makeTable(["Name", "Ship"], ["", ""], ["", "Osw"]));
  });
});
