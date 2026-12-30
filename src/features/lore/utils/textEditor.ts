import type { Node, ResolvedPos } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { Extension, getSchema } from "@tiptap/react";
import type { Editor, JSONContent } from "@tiptap/react";
import { isBlank } from "../../../shared/utils/cleanText.ts";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import type { WordSource } from "./fieldHistory.ts";
import { LIST_TYPES } from "./formatText.ts";
import { isObject, readList } from "./readJson.ts";
import { DEEPEST_LIST, readTextAlign } from "./richText.ts";
import { getTextFormats } from "./textFormats.ts";
import { getBlockSpacing } from "./textSpacing.ts";
import type { TextSpacing } from "./textSpacing.ts";

// A paragraph that wasn't changed is still the same object, so it isn't read again
const attributesByBlock = new WeakMap<Node, ReturnType<typeof getTextAttributes>>();

function getBlockAttributes(block: Node) {
  const known = attributesByBlock.get(block);
  if (known) {
    return known;
  }

  const attributes = getTextAttributes(block.textBetween(0, block.content.size, " "));
  attributesByBlock.set(block, attributes);
  return attributes;
}

// Like RichText on the reading page: each paragraph and list has the direction of its own words, and
// the spacing of the field. All of it is only drawn, never saved.
function getDrawnAttributes(node: Node, spacing: TextSpacing) {
  const attributes: Record<string, string> = {};
  const isList = LIST_TYPES.includes(node.type.name);

  // A list's sign stands where the first line of its item does
  const firstLine = node.type.name === "listItem" ? node.firstChild : null;
  const itemAlign = firstLine?.type.name === "paragraph" ? readTextAlign(firstLine.attrs.textAlign) : undefined;
  if (itemAlign) attributes["data-text-align"] = itemAlign;

  if (isList || node.isTextblock) {
    const { dir, lang, "data-script": script } = getBlockAttributes(node);
    if (dir) attributes.dir = dir;
    if (node.isTextblock && lang) attributes.lang = lang;
    if (node.isTextblock && script) attributes["data-script"] = script;
  }

  if (node.isTextblock) {
    const { letterSpacing, lineHeight } = getBlockSpacing(node.textContent, spacing);
    const styles = [letterSpacing && `letter-spacing: ${letterSpacing}`, lineHeight && `line-height: ${lineHeight}`];
    const style = styles.filter(Boolean).join("; ");
    if (style) attributes.style = style;
  }

  return attributes;
}

function getDecorations(doc: Node, spacing: TextSpacing) {
  const decorations: Decoration[] = [];

  doc.descendants((node, position) => {
    const attributes = getDrawnAttributes(node, spacing);
    if (Object.keys(attributes).length > 0) {
      decorations.push(Decoration.node(position, position + node.nodeSize, attributes));
    }
    return !node.isTextblock;
  });

  // The placeholder shows in an empty text; lore-editor.css draws it
  const [first] = doc.children;
  if (doc.childCount === 1 && first.isTextblock && first.content.size === 0) {
    decorations.push(Decoration.node(0, first.nodeSize, { class: "is-empty" }));
  }

  return { spacing, decorations: DecorationSet.create(doc, decorations) };
}

const SPACING = "textSpacing";

// The sliders of the field's menu change how its text is drawn, but not the text
export function drawSpacing(editor: Editor, spacing: TextSpacing) {
  editor.view.dispatch(editor.state.tr.setMeta(SPACING, spacing));
}

export const TextLines = Extension.create({
  name: "textLines",
  addProseMirrorPlugins() {
    const key = new PluginKey<ReturnType<typeof getDecorations>>("textLines");

    return [
      new Plugin({
        key,
        state: {
          init: (_config, state) => getDecorations(state.doc, {}),
          apply: (transaction, current) => {
            const spacing: TextSpacing | undefined = transaction.getMeta(SPACING);
            return spacing || transaction.docChanged ? getDecorations(transaction.doc, spacing ?? current.spacing) : current;
          },
        },
        props: { decorations: (state) => key.getState(state)?.decorations },
      }),
    ];
  },
});

function getListDepth(node: Node): number {
  const inside = node.children.map((child) => (child.isTextblock ? 0 : getListDepth(child)));
  return Math.max(0, ...inside) + (LIST_TYPES.includes(node.type.name) ? 1 : 0);
}

// Readers see lists in lists only so deep, so a step deeper does nothing
const ListDepthLimit = Extension.create({
  name: "listDepthLimit",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        filterTransaction: (transaction, state) =>
          !transaction.docChanged || getListDepth(transaction.doc) <= Math.max(DEEPEST_LIST, getListDepth(state.doc)),
      }),
    ];
  },
});

const WALKING_KEYS = ["Tab", "Escape", "Shift", "Control", "Alt", "Meta"];

// Tab moves a list item only while somebody writes in the text. Whoever walks through the page with
// it, or has pressed Escape, goes on to the next field.
export const TabLeaves = Extension.create({
  name: "tabLeaves",
  // In a table Tab goes through the cells also for those who come with it
  addOptions: () => ({ isUsedAtOnce: false }),
  addProseMirrorPlugins() {
    const { isUsedAtOnce } = this.options;
    let isWriting = false;

    function setWriting(value: boolean) {
      isWriting = value;
      return false;
    }

    return [
      new Plugin({
        props: {
          handleDOMEvents: {
            focus: () => setWriting(isUsedAtOnce),
            mouseup: () => setWriting(true),
            keydown: (_view, event) => {
              if (!WALKING_KEYS.includes(event.key)) return setWriting(true);
              if (event.key === "Escape") return setWriting(false);
              // true: the editor leaves this key to the browser
              return event.key === "Tab" && !isWriting;
            },
          },
        },
      }),
    ];
  },
});

// Enter on a button of the toolbar or in a dialog gives the focus back to the text. While that key is
// still held down, it doesn't replace the selected words.
export const EnterBegins = Extension.create({
  name: "enterBegins",
  addProseMirrorPlugins() {
    let hasBegun = false;

    return [
      new Plugin({
        props: {
          handleDOMEvents: {
            focus: () => {
              hasBegun = false;
              return false;
            },
            keydown: (_view, event) => {
              if (event.key !== "Enter") return false;
              hasBegun ||= !event.repeat;
              if (!hasBegun) event.preventDefault();
              return !hasBegun;
            },
          },
        },
      }),
    ];
  },
});

const TOOLS = [TextLines, ListDepthLimit, TabLeaves, EnterBegins];
export const TEXT_EXTENSIONS = [...getTextFormats("text"), ...TOOLS];
export const NOTE_EXTENSIONS = [...getTextFormats("note"), ...TOOLS];

const textSchema = getSchema(TEXT_EXTENSIONS);

// Whether everything in the stored value is still there after the editor has read it
function isKept(stored: unknown, read: unknown): boolean {
  if (stored === null || stored === undefined) return true;
  if (Array.isArray(stored)) {
    const items = readList(read);
    return items.length === stored.length && stored.every((item, index) => isKept(item, items[index]));
  }
  if (isObject(stored)) {
    const values = isObject(read) ? read : {};
    return Object.entries(stored).every(([key, value]) =>
      // Bold and italic is the same as italic and bold
      key === "marks"
        ? readList(value).every((mark) => readList(values.marks).some((other) => isKept(mark, other)))
        : isKept(value, values[key]),
    );
  }
  return stored === read;
}

// Tiptap opens a text with something it doesn't know as an empty one, or leaves it out, and saving
// would lose it
export function canEditText(content: unknown, schema = textSchema) {
  if (content === undefined) {
    return true;
  }

  try {
    const doc = schema.nodeFromJSON(content);
    doc.check();
    return isKept(content, doc.toJSON());
  } catch {
    return false;
  }
}

// Most cells aren't merged
const isUsual = (key: string, value: unknown) => value === null || (["colspan", "rowspan"].includes(key) && value === 1);

// The text as it's stored. Tiptap writes down what a paragraph or a link doesn't have, too.
export function toContent({ type, attrs, content, ...node }: JSONContent): JSONContent {
  const known = Object.entries(attrs ?? {}).filter(([key, value]) => !isUsual(key, value));
  const marks = node.marks?.map((mark) => toContent(mark));

  return {
    type,
    ...(known.length > 0 && { attrs: Object.fromEntries(known) }),
    ...(content && { content: content.map(toContent) }),
    ...node,
    ...(marks && { marks }),
  } as JSONContent;
}

// Tiptap marks what comes from its own Ctrl+Z and Ctrl+Y
export function getWordSource(transaction: Transaction): WordSource {
  const step = transaction.getMeta("history$");
  if (!step) return "typed";
  return step.redo ? "redo" : "undo";
}

const isOrderedList = (node: Node) => node.type.name === "orderedList";

// The lists that go on after the cursor keep their numbers
function withNumbers(node: Node, cursor: ResolvedPos, depth = 0): Node {
  const child = node.firstChild;
  if (node.isTextblock || !child) return node;

  const attrs = isOrderedList(node) ? { ...node.attrs, start: node.attrs.start + cursor.index(depth) } : node.attrs;
  return node.type.create(attrs, node.content.replaceChild(0, withNumbers(child, cursor, depth + 1)));
}

// The first or last paragraph is empty when the cursor stood at its edge
function withoutEmptyEdge(node: Node, edge: "first" | "last"): Node | null {
  if (node.isTextblock) return node.content.size > 0 ? node : null;

  const child = edge === "first" ? node.firstChild : node.lastChild;
  if (!child) return null;

  const kept = withoutEmptyEdge(child, edge);
  // Without its first item a list goes on with the next number
  const attrs = !kept && edge === "first" && isOrderedList(node) ? { ...node.attrs, start: node.attrs.start + 1 } : node.attrs;
  const others = edge === "first" ? node.children.slice(1) : node.children.slice(0, -1);
  const children = (edge === "first" ? [kept, ...others] : [...others, kept]).filter((item) => item !== null);
  // Fills in what has to be there, like the paragraph of a list item
  return children.length > 0 ? (node.type.createAndFill(attrs, children) ?? null) : null;
}

// The text before and after the cursor. Null when there are no words on one of the sides.
export function splitAtCursor({ doc, selection }: Pick<EditorState, "doc" | "selection">) {
  const head = withoutEmptyEdge(doc.cut(0, selection.from), "last");
  const tail = withoutEmptyEdge(withNumbers(doc.cut(selection.from), selection.$from), "first");
  if (!head || !tail || isBlank(head.textContent) || isBlank(tail.textContent)) {
    return null;
  }

  return [toContent(head.toJSON()), toContent(tail.toJSON())] as const;
}

// "---" typed on a line of its own (an iPhone makes "—-" of it) becomes a divider. Gives the text
// before and after that line; undefined where there are no words. `before`: the text until then.
export function splitAtDivider({ doc, selection }: Pick<EditorState, "doc" | "selection">, before: Node) {
  const { $from, empty } = selection;
  const isTyped = empty && doc.content.size > before.content.size && $from.parentOffset === $from.parent.content.size;
  if (!isTyped || $from.depth !== 1 || !/^(---|—-)$/.test($from.parent.textContent)) {
    return null;
  }

  const getPart = (part: Node, edge: "first" | "last") => {
    const kept = withoutEmptyEdge(part, edge);
    return kept && !isBlank(kept.textContent) ? toContent(kept.toJSON()) : undefined;
  };
  return { head: getPart(doc.cut(0, $from.before()), "last"), tail: getPart(doc.cut($from.after()), "first") };
}
