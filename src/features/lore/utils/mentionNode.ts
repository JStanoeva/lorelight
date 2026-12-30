import { Plugin } from "@tiptap/pm/state";
import { Fragment, Slice } from "@tiptap/pm/model";
import type { Node as TextNode } from "@tiptap/pm/model";
import { Node } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import { cleanText, isBlank } from "../../../shared/utils/cleanText.ts";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import { getEntryTitle } from "./entryTitle.ts";
import type { LinkedLoreById } from "./linkedLore.ts";
import { readText } from "./readJson.ts";
import { readLoreId } from "./richText.ts";

declare module "@tiptap/core" {
  interface Storage {
    mention?: MentionStorage;
  }
}

// What the mentions of a text need to know from the page around it
export interface MentionNames {
  linkedLore: LinkedLoreById;
  // What visitors read on this page, by the id of the entry
  placedNames: Map<string, string>;
}

interface MentionStorage extends MentionNames {
  // Of each mention on the page
  drawings: Set<() => void>;
}

// The writer reads the entry's newest name. The stored one is for readers who can't open the entry.
function readMention({ attrs }: TextNode, linkedLore?: LinkedLoreById) {
  const loreId = readLoreId(attrs.kind, attrs.id);
  const lore = loreId ? linkedLore?.get(loreId) : undefined;
  return { loreId, lore, name: lore ? getEntryTitle(lore) : readText(attrs.label) };
}

// Where the words are copied to, "Untitled entry" isn't a name
function getCopiedName(node: TextNode, editor?: Editor) {
  const { lore, name } = readMention(node, editor?.extensionStorage.mention?.linkedLore);
  return lore && isBlank(lore.title) ? readText(node.attrs.label) : name;
}

// Of a mention in the editor, or of its link on the reading page. Another website has no entries.
function readPastedMention(element: HTMLElement) {
  const link = element instanceof HTMLAnchorElement && element.origin === window.location.origin ? element : null;
  const id = readLoreId("lore", element.dataset.mention ?? link?.pathname.split("/lore/")[1]);
  const label = cleanText(element.textContent);
  return id && label ? { kind: "lore", id, label } : false;
}

// On a page that has the entry already, a pasted or dragged one keeps the name visitors read there
function withPlacedNames(content: Fragment, placedNames: MentionNames["placedNames"]): Fragment {
  const nodes = content.content.map((node) => {
    if (node.type.name !== "mention") return node.copy(withPlacedNames(node.content, placedNames));
    const loreId = readLoreId(node.attrs.kind, node.attrs.id);
    const label = (loreId && placedNames.get(loreId)) || node.attrs.label;
    return node.type.create({ ...node.attrs, label }, null, node.marks);
  });
  return Fragment.fromArray(nodes);
}

// The name of another entry, in the middle of a text
export const MentionNode = Node.create({
  name: "mention",
  group: "inline",
  inline: true,
  atom: true,
  selectable: false,

  addStorage: (): MentionStorage => ({ linkedLore: new Map(), placedNames: new Map(), drawings: new Set() }),

  addAttributes() {
    const unread = { default: null, rendered: false, parseHTML: () => null };
    return { kind: unread, id: unread, label: unread };
  },

  // Wherever the words of a text are read, the name is one of them
  extendNodeSchema: ({ name }) =>
    name === "mention" ? { leafText: ({ attrs }: TextNode) => readText(attrs.label) } : {},

  // Before the rule for links
  parseHTML: () =>
    ["span[data-mention]", "a.lore-mention[href]"].map((tag) => ({ tag, priority: 60, getAttrs: readPastedMention })),

  renderHTML({ node }) {
    return ["span", { "data-mention": node.attrs.id }, getCopiedName(node, this.editor)];
  },
  renderText({ node }) {
    return getCopiedName(node, this.editor);
  },

  addNodeView() {
    const { storage } = this;

    return ({ node }) => {
      // Like WriterText
      const dom = document.createElement("bdi");

      function draw() {
        const { lore, name } = readMention(node, storage.linkedLore);
        const text = name || "Entry unavailable";
        dom.textContent = text;
        dom.classList.toggle("lore-mention", Boolean(lore));
        for (const [key, value] of Object.entries({ dir: undefined, lang: undefined, ...getTextAttributes(text) })) {
          if (value) dom.setAttribute(key, value);
          else dom.removeAttribute(key);
        }
      }

      draw();
      storage.drawings.add(draw);
      return { dom, destroy: () => storage.drawings.delete(draw), ignoreMutation: () => true };
    };
  },

  addKeyboardShortcuts() {
    // A browser alone would leave some of them, or take a letter or a word too
    const removeBeside = (side: "nodeBefore" | "nodeAfter") =>
      this.editor.commands.command(({ tr }) => {
        const { $from, empty, from } = tr.selection;
        const node = $from[side];
        if (!empty || node?.type !== this.type) return false;
        tr.delete(...(side === "nodeBefore" ? ([from - 1, from] as const) : ([from, from + 1] as const)));
        return true;
      });

    return {
      Backspace: () => removeBeside("nodeBefore"),
      "Ctrl-Backspace": () => removeBeside("nodeBefore"),
      Delete: () => removeBeside("nodeAfter"),
      "Ctrl-Delete": () => removeBeside("nodeAfter"),
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          transformPasted: ({ content, openStart, openEnd }) =>
            new Slice(withPlacedNames(content, this.storage.placedNames), openStart, openEnd),
        },
      }),
    ];
  },
});

// After a rename, or when a pasted mention turns out to be known. The text itself doesn't change.
export function drawMentions(editor: Editor, { linkedLore, placedNames }: MentionNames) {
  const { mention } = editor.extensionStorage;
  if (mention) {
    Object.assign(mention, { linkedLore, placedNames });
    mention.drawings.forEach((draw) => draw());
  }
}
