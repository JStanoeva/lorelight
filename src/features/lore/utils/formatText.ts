import type { Node, ResolvedPos } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import type { Command, Editor, Range } from "@tiptap/react";
import { readTone } from "./fieldStyle.ts";
import type { Tone } from "./fieldStyle.ts";
import { readText } from "./readJson.ts";
import { readHeadingSize, readTextAlign } from "./richText.ts";
import type { TextAlign } from "./richText.ts";

export const LIST_TYPES = ["bulletList", "orderedList"];

// 0: no heading
export type LineSize = 0 | 1 | 2 | 3;
// auto: where the line's writing system begins
export type LineAlign = TextAlign | "auto";

const getSize = (line: Node): LineSize => (line.type.name === "heading" ? readHeadingSize(line.attrs.level) : 0);
const getAlign = (line: Node): LineAlign => readTextAlign(line.attrs.textAlign) ?? "auto";

// Where the paragraphs and headings are that are selected, if only in part
function getLines(doc: Node, { from, to }: Range) {
  const lines: ResolvedPos[] = [];
  doc.nodesBetween(from, to, (node, position) => {
    if (node.isTextblock) lines.push(doc.resolve(position + 1));
    return !node.isTextblock;
  });
  return lines;
}

// Several cells of a table can be selected, and each of them is a range
function getSelectedLines({ doc, selection }: Pick<Transaction, "doc" | "selection">) {
  return selection.ranges.flatMap(({ $from, $to }) => getLines(doc, { from: $from.pos, to: $to.pos }));
}

function getList(line: ResolvedPos) {
  const depths = Array.from({ length: line.depth }, (_, index) => line.depth - index);
  return depths.map((depth) => line.node(depth).type.name).find((name) => LIST_TYPES.includes(name));
}

// Of the selected words, for the buttons above them. Lists, sizes and alignments: of the first line.
export interface TextLook {
  from: number;
  to: number;
  hasWords: boolean;
  isBold: boolean;
  isItalic: boolean;
  isUnderlined: boolean;
  isStruck: boolean;
  tone: Tone | undefined;
  // "" without one
  link: string;
  list: string | undefined;
  size: LineSize;
  align: LineAlign;
}

export function getTextLook(editor: Editor): TextLook {
  const { doc, selection } = editor.state;
  const [line] = getSelectedLines(editor.state);

  return {
    from: Math.min(...selection.ranges.map(({ $from }) => $from.pos)),
    to: Math.max(...selection.ranges.map(({ $to }) => $to.pos)),
    hasWords: !selection.empty && doc.textContent !== "",
    isBold: editor.isActive("bold"),
    isItalic: editor.isActive("italic"),
    isUnderlined: editor.isActive("underline"),
    isStruck: editor.isActive("strike"),
    tone: readTone(editor.getAttributes("color").name),
    link: readText(editor.getAttributes("link").href),
    list: line && getList(line),
    size: line ? getSize(line.parent) : 0,
    align: line ? getAlign(line.parent) : "auto",
  };
}

// What all lines have in common. Undefined when they differ.
export function getCommonLook(doc: Node) {
  const lines = getLines(doc, { from: 0, to: doc.content.size }).map((line) => line.parent);
  const getCommon = <Value>(read: (line: Node) => Value) => {
    const values = new Set(lines.map(read));
    return values.size === 1 ? [...values][0] : undefined;
  };

  return { size: getCommon(getSize), align: getCommon(getAlign) };
}

// A list can't have headings, so it ends where one begins
export function setLineSize(editor: Editor, size: LineSize) {
  const lines = getLines(editor.state.doc, editor.state.selection);
  if (lines.every((line) => getSize(line.parent) === size)) {
    return;
  }

  const isInList = lines.some(getList);
  const start = isInList ? editor.chain().clearNodes() : editor.chain();

  start
    .command(({ tr }) => {
      const { paragraph, heading } = editor.schema.nodes;
      tr.setBlockType(tr.selection.from, tr.selection.to, size === 0 ? paragraph : heading, ({ attrs }) =>
        size === 0 ? { textAlign: attrs.textAlign } : { textAlign: attrs.textAlign, level: size },
      );
      return true;
    })
    .run();
}

function alignLines(tr: Transaction, align: LineAlign, lines: ResolvedPos[]) {
  for (const line of lines) {
    tr.setNodeAttribute(line.before(), "textAlign", align === "auto" ? null : align);
  }
  return tr;
}

export function setLineAlign(editor: Editor, align: LineAlign) {
  editor.commands.command(({ tr }) => {
    alignLines(tr, align, getSelectedLines(tr));
    return true;
  });
}

// The text without the alignments of single lines. Null when none has one.
export function getUnalignedText({ doc, tr }: EditorState) {
  return getCommonLook(doc).align === "auto" ? null : alignLines(tr, "auto", getLines(doc, { from: 0, to: doc.content.size })).doc;
}

export function setTone(editor: Editor, tone: Tone | null) {
  if (tone) {
    editor.commands.setMark("color", { name: tone });
  } else {
    editor.commands.unsetMark("color");
  }
}

export function clearFormats(editor: Editor) {
  editor.chain().unsetAllMarks().clearNodes().run();
}

// Of the selected words, or of the link the cursor stands in. null takes the link away.
export function setLink(editor: Editor, address: string | null) {
  const { selection } = editor.state;
  const link = editor.chain().extendMarkRange("link");
  // Selected as before. Otherwise the whole link is, and the next letter would replace it.
  const selectAsBefore: Command = ({ tr }) => {
    tr.setSelection(selection.map(tr.doc, tr.mapping));
    return true;
  };

  if (!address) {
    link.unsetLink().command(selectAsBefore).run();
  } else if (selection.empty && !editor.isActive("link")) {
    const marks = [{ type: "link", attrs: { href: address } }];
    editor.commands.insertContent({ type: "text", text: address.replace(/^mailto:/i, ""), marks });
  } else {
    link.setLink({ href: address }).command(selectAsBefore).run();
  }
}

// The menu of a field formats all of its text. Then the cursor stands at its end.
export function formatAll(editor: Editor, format: () => void) {
  editor.commands.selectAll();
  format();
  editor.commands.focus("end", { scrollIntoView: false });
}
