import { Fragment, Slice } from "@tiptap/pm/model";
import type { Node as TextNode } from "@tiptap/pm/model";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { CellSelection, TableMap } from "@tiptap/pm/tables";
import { getSchema } from "@tiptap/react";
import { describe, expect, it } from "vitest";
import { getTableLook } from "./tableCells.ts";
import { TABLE_EXTENSIONS } from "./tableEditor.ts";
import { holdsCells, pasteIntoTable, toCellContent } from "./tablePaste.ts";

const schema = getSchema(TABLE_EXTENSIONS);
const { doc, table, tableRow, tableCell, tableHeader, paragraph } = schema.nodes;
const line = (words: string) => paragraph.create(null, words ? schema.text(words) : null);
const cell = (words: string, attrs = {}, type = tableCell) => type.create(attrs, words.split("/").map(line));

// "Name | Ship": two cells. The first row has the headings.
function makeTable(...rows: string[]) {
  const makeRow = (row: string, index: number) =>
    tableRow.create(null, row.split("|").map((words) => cell(words.trim(), {}, index === 0 ? tableHeader : tableCell)));
  return table.create(null, rows.map(makeRow));
}

function read(state: EditorState) {
  const readCell = (item: TextNode) => item.children.map(({ textContent }) => textContent).join("/");
  return state.doc.child(0).children.map((row) => row.children.map(readCell).join(" | "));
}

const crew = ["Name | Ship | Port", "Iria | Gull | Larkhaven", "Tam | Tern | Oldmere"];

// `to`: several selected cells, instead of a cursor behind the words of the first
function open([row, column]: [number, number], to?: [number, number]) {
  const state = EditorState.create({ doc: doc.create(null, makeTable(...crew)) });
  const map = TableMap.get(state.doc.child(0));
  const getCell = (y: number, x: number) => map.map[y * map.width + x] + 1;
  const start = getCell(row, column);
  const end = start + (state.doc.nodeAt(start)?.nodeSize ?? 0) - 2;
  const selection = to ? CellSelection.create(state.doc, start, getCell(...to)) : TextSelection.create(state.doc, end);
  return state.apply(state.tr.setSelection(selection));
}

const slice = (...nodes: TextNode[]) => new Slice(Fragment.from(nodes), 0, 0);

// Like the editor does it. What isn't for the table goes in at the cursor.
function paste(state: EditorState, pasted: Slice) {
  const content = toCellContent(pasted);
  return state.apply(pasteIntoTable(state, content) ?? state.tr.replaceSelection(content));
}

describe("several cells", () => {
  it("go over the ones that are there, and the table grows", () => {
    const pasted = paste(open([2, 2]), slice(makeTable("a | b", "c | d")));

    expect(read(pasted)).toEqual(["Name | Ship | Port | ", "Iria | Gull | Larkhaven | ", "Tam | Tern | a | b", " |  | c | d"]);
    pasted.doc.check();
  });

  it("leave the cursor behind the last one, so the next letter replaces nothing", () => {
    const pasted = paste(open([1, 0]), slice(makeTable("a | b", "c | d")));

    expect(getTableLook(pasted)).toMatchObject({ row: 2, column: 1 });
    expect(read(pasted.apply(pasted.tr.insertText("!")))).toEqual([crew[0], "a | b | Larkhaven", "c | d! | Oldmere"]);
  });

  it("stay headings in the first row, and are none under it", () => {
    const types = (state: EditorState) => state.doc.child(0).children.map((row) => row.children.map(({ type }) => type.name));

    expect(types(paste(open([0, 0]), slice(makeTable("a | b", "c | d"))))).toEqual(types(open([0, 0])));
    expect(types(paste(open([1, 0]), slice(makeTable("a | b", "c | d"))))).toEqual(types(open([0, 0])));
  });

  it("fill the selected ones as often as they fit, and otherwise once", () => {
    const row = slice(makeTable("a | b | c"));
    const square = slice(makeTable("a | b", "c | d"));

    expect(read(paste(open([1, 0], [2, 2]), row))).toEqual([crew[0], "a | b | c", "a | b | c"]);
    expect(read(paste(open([0, 0], [2, 2]), square))).toEqual(["a | b | Port", "c | d | Larkhaven", crew[2]]);
    expect(read(paste(open([1, 0], [1, 1]), square))).toEqual([crew[0], "a | b | Larkhaven", "c | d | Oldmere"]);
  });

  it("may come as rows or cells without their table, or with an empty line after it", () => {
    const { children } = makeTable("a | b", "c | d");
    const result = [crew[0], "a | b | Larkhaven", "c | d | Oldmere"];

    expect(read(paste(open([1, 0]), slice(...children)))).toEqual(result);
    expect(read(paste(open([1, 0]), slice(makeTable("a | b", "c | d"), line(""))))).toEqual(result);
    expect(read(paste(open([1, 0]), slice(...children[0].children)))).toEqual([crew[0], "a | b | Larkhaven", crew[2]]);
  });
});

describe("merged cells", () => {
  const pasteRows = (...rows: TextNode[][]) =>
    read(paste(open([1, 0]), slice(table.create(null, rows.map((cells) => tableRow.create(null, cells))))));

  it("come apart, and the words stay in the first one", () => {
    const rows = [[cell("Crew", { colspan: 2, rowspan: 2 }), cell("a")], [cell("b")], [cell("c"), cell("d", { rowspan: 2 }), cell("e")], [cell("f"), cell("g")]];

    expect(pasteRows(...rows)).toEqual([crew[0], "Crew |  | a", " |  | b", "c | d | e", "f |  | g"]);
  });

  it("don't reach further than the cells with words", () => {
    expect(pasteRows([cell("Crew", { colspan: 1000 })], [cell("a", { rowspan: 50 }), cell("b")])).toEqual([crew[0], "Crew |  | Larkhaven", "a | b | Oldmere"]);
  });

  it("may be wide in the middle", () => {
    expect(pasteRows([cell("a", { colspan: 1000 }), cell("b")])).toEqual([crew[0], "a | b | Larkhaven", crew[2]]);
    expect(pasteRows([cell("a", { colspan: 1000 })])).toEqual([crew[0], "Iriaa | Gull | Larkhaven", crew[2]]);
  });

  it("may overlap", () => {
    expect(pasteRows([cell("a"), cell("b", { rowspan: 2 })], [cell("c", { colspan: 2 })])).toEqual([crew[0], "a | b | Larkhaven", "c |  | Oldmere"]);
  });
});

describe("words", () => {
  it("of a single cell go in at the cursor", () => {
    expect(read(paste(open([2, 1]), slice(makeTable("Mira"))))).toEqual([crew[0], crew[1], "Tam | TernMira | Oldmere"]);
    expect(read(paste(open([2, 1]), slice(makeTable("Mira/Osw"))))).toEqual([crew[0], crew[1], "Tam | TernMira/Osw | Oldmere"]);
  });

  it("beside a table stay in the cell together with it", () => {
    const pasted = paste(open([1, 1]), slice(line("Crew"), makeTable("a | b"), schema.text("After") as TextNode));

    expect(read(pasted)).toEqual([crew[0], "Iria | GullCrew/a/b/After | Larkhaven", crew[2]]);
    pasted.doc.check();
  });

  it("go into each selected cell", () => {
    expect(read(paste(open([1, 0], [2, 1]), slice(line("Mira"))))).toEqual([crew[0], "Mira | Mira | Larkhaven", "Mira | Mira | Oldmere"]);
  });

  it("aren't replaced by a picture, which has none", () => {
    expect(read(paste(open([1, 0], [2, 1]), Slice.empty))).toEqual(crew);
    expect(pasteIntoTable(open([1, 0]), Slice.empty)).toBeUndefined();
  });

  it("without a table are left to the editor", () => {
    const words = slice(line("Mira"));

    expect(toCellContent(words)).toBe(words);
    expect(pasteIntoTable(open([1, 0]), words)).toBeUndefined();
    expect(holdsCells(words)).toBe(false);
    expect(holdsCells(toCellContent(slice(makeTable("Mira"))))).toBe(false);
    expect(holdsCells(toCellContent(slice(makeTable("a | b"))))).toBe(true);
  });
});
