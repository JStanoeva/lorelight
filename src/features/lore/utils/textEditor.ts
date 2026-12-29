import type { Node } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { Extension, getSchema, InputRule } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { isSafeLink } from "../../../shared/utils/isSafeLink.ts";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import { isObject, readList } from "./readJson.ts";
import { DEEPEST_LIST } from "./richText.ts";

const LIST_TYPES = ["bulletList", "orderedList"];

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

// Like RichText on the reading page: each paragraph and list has the direction of its own words.
// They're only drawn, never saved.
function getDecorations(doc: Node) {
  const decorations: Decoration[] = [];

  doc.descendants((node, position) => {
    if (!node.isTextblock && !LIST_TYPES.includes(node.type.name)) {
      return !node.isLeaf;
    }

    const { dir, lang, "data-script": script } = getBlockAttributes(node);
    const attributes: Record<string, string> = {};
    if (dir) attributes.dir = dir;
    if (node.isTextblock && lang) attributes.lang = lang;
    if (node.isTextblock && script) attributes["data-script"] = script;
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

  return DecorationSet.create(doc, decorations);
}

const TextDirections = Extension.create({
  name: "textDirections",
  addProseMirrorPlugins() {
    const key = new PluginKey<DecorationSet>("textDirections");

    return [
      new Plugin({
        key,
        state: {
          init: (_config, state) => getDecorations(state.doc),
          apply: (transaction, current) => (transaction.docChanged ? getDecorations(transaction.doc) : current),
        },
        props: { decorations: (state) => key.getState(state) },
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
const TabLeaves = Extension.create({
  name: "tabLeaves",
  addProseMirrorPlugins() {
    let isWriting = false;

    function setWriting(value: boolean) {
      isWriting = value;
      return false;
    }

    return [
      new Plugin({
        props: {
          handleDOMEvents: {
            focus: () => setWriting(false),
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

// Typed without a protocol, "example.com" gets its https:// from the editor. Everything the browser
// takes for a complete address has to be a safe one.
export function isAllowedAddress(address: string) {
  return URL.canParse(address) ? isSafeLink(address) : /^[^/\\#?\s]\S*\.\S/.test(address);
}

// "1204. The siege begins" starts with a year, so only a short number begins a list
const LoreKit = StarterKit.extend({
  addExtensions() {
    const extensions = this.parent?.() ?? [];
    return extensions.map((extension) =>
      extension.name === "orderedList"
        ? extension.extend({
            addInputRules() {
              const rules: InputRule[] = this.parent?.() ?? [];
              return rules.map(({ handler }) => new InputRule({ find: /^(\d{1,2})\.\s$/, handler }));
            },
          })
        : extension,
    );
  },
});

export const TEXT_EXTENSIONS = [
  LoreKit.configure({
    blockquote: false,
    code: false,
    codeBlock: false,
    heading: false,
    horizontalRule: false,
    trailingNode: false,
    link: {
      openOnClick: false,
      defaultProtocol: "https",
      // The reading page decides how a link opens, so only its address is saved
      HTMLAttributes: { target: null, rel: null, class: null },
      isAllowedUri: isAllowedAddress,
    },
  }),
  TextDirections,
  ListDepthLimit,
  TabLeaves,
];

const schema = getSchema(TEXT_EXTENSIONS);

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
export function canEditText(content: unknown) {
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
