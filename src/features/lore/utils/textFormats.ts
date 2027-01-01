import { Extension, InputRule, Mark, Node } from "@tiptap/react";
import type { Attributes } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { readTone } from "./fieldStyle.ts";
import { canBecomeLink } from "./linkAddress.ts";
import { MentionNode } from "./mentionNode.ts";
import { readHeadingSize, readTextAlign } from "./richText.ts";

// What a text can look like. renderHTML: how it's drawn while somebody writes. parseHTML: what a
// pasted text has to look like to become it.

// Notes: highlights and spoilers. They have no headings of their own, but keep those they came with.
type TextKind = "text" | "note" | "table";
const HAS_HEADINGS = { levels: [1, 2, 3] as (1 | 2 | 3)[] };
const HAS_NO_HEADINGS = { levels: [] };

// Lists and paragraphs in a cell are read by themselves
function isPlainCell(cell: HTMLElement) {
  return Boolean(cell.textContent?.trim()) && !cell.querySelector("p, div, ul, ol, table, h1, h2, h3, h4, h5, h6");
}

const LoreKit = StarterKit.extend({
  addExtensions() {
    const extensions = this.parent?.() ?? [];

    return extensions.map((extension) => {
      // The page's title is the only h1, so the three sizes are h2 to h4. data-level: without it, a
      // heading would be a size smaller each time it's copied.
      if (extension instanceof Node && extension.name === "heading") {
        return extension.extend({
          addAttributes: () => ({
            level: {
              default: 1,
              parseHTML: ({ dataset }: HTMLElement) => (dataset.level ? readHeadingSize(Number(dataset.level)) : null),
              renderHTML: ({ level }: { level?: unknown }) => ({ "data-level": level }),
            },
          }),
          parseHTML() {
            const sizes = this.options.levels.length > 0 ? [1, 2, 3, 3, 3, 3] : [];
            return sizes.map((level, index) => ({ tag: `h${index + 1}`, attrs: { level } }));
          },
          renderHTML: ({ node, HTMLAttributes }) => [`h${readHeadingSize(node.attrs.level) + 1}`, HTMLAttributes, 0],
        });
      }

      // In a text, each cell of a pasted table becomes a line. Its words would run into the next ones.
      if (extension instanceof Node && extension.name === "paragraph") {
        return extension.extend({
          parseHTML: () => [{ tag: "p" }, { tag: "td, th", priority: 10, getAttrs: (cell) => (isPlainCell(cell) ? null : false) }],
        });
      }

      // Of a pasted link only its address is taken over
      if (extension instanceof Mark && extension.name === "link") {
        return extension.extend({
          addAttributes() {
            const { href, ...others }: Attributes = this.parent?.() ?? {};
            const unread = Object.entries(others).map(([name, attribute]) => [name, { ...attribute, parseHTML: () => null }]);
            return { href, ...Object.fromEntries(unread) };
          },
        });
      }

      // "1204. The siege begins" starts with a year, so only a short number begins a list
      if (extension.name === "orderedList") {
        return extension.extend({
          addInputRules() {
            const rules: InputRule[] = this.parent?.() ?? [];
            return rules.map(({ handler }) => new InputRule({ find: /^(\d{1,2})\.\s$/, handler }));
          },
        });
      }

      return extension;
    });
  },
});

// One of the writer's colours. Colours of other pages are left out: they'd fit neither light nor dark.
const InkColor = Mark.create({
  name: "color",
  // Around underlines, so they have the colour too
  priority: 900,
  addAttributes: () => ({
    name: {
      default: null,
      parseHTML: ({ dataset }: HTMLElement) => dataset.tone,
      renderHTML: ({ name }: { name?: unknown }) => ({ "data-tone": name }),
    },
  }),
  parseHTML: () => [{ tag: "span[data-tone]", getAttrs: ({ dataset }: HTMLElement) => (readTone(dataset.tone) ? null : false) }],
  renderHTML: ({ HTMLAttributes }) => ["span", HTMLAttributes, 0],
});

// Of a single paragraph or heading. Without it, a line begins where its writing system does.
const TextAlignment = Extension.create({
  name: "textAlignment",
  addOptions: () => ({ types: ["paragraph"] }),
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          textAlign: {
            default: null,
            parseHTML: ({ dataset }: HTMLElement) => readTextAlign(dataset.textAlign),
            renderHTML: ({ textAlign }: { textAlign?: unknown }) => (textAlign ? { "data-text-align": textAlign } : {}),
          },
        },
      },
    ];
  },
});

// In the cells of a table there are only lines
const NO_BLOCKS = {
  document: false,
  gapcursor: false,
  heading: false,
  bulletList: false,
  orderedList: false,
  listItem: false,
  listKeymap: false,
} as const;

export function getTextFormats(kind: TextKind) {
  return [
    LoreKit.configure({
      blockquote: false,
      code: false,
      codeBlock: false,
      heading: kind === "text" ? HAS_HEADINGS : HAS_NO_HEADINGS,
      horizontalRule: false,
      trailingNode: false,
      // The page has one list of steps for the whole entry
      undoRedo: false,
      link: {
        openOnClick: false,
        defaultProtocol: "https",
        // The reading page decides how a link opens, so only its address is saved
        HTMLAttributes: { target: null, rel: null, class: null },
        isAllowedUri: canBecomeLink,
        shouldAutoLink: canBecomeLink,
      },
      ...(kind === "table" && NO_BLOCKS),
    }),
    InkColor,
    TextAlignment.configure({ types: kind === "table" ? ["paragraph"] : ["paragraph", "heading"] }),
    MentionNode,
  ];
}
