import { EditorState, TextSelection } from "@tiptap/pm/state";
import { Editor, getSchema } from "@tiptap/react";
import { describe, expect, it } from "vitest";
import type { LinkedLore } from "../services/loreService.ts";
import { getMentionChoices, getMentionQuery, insertMention } from "./mentionQuery.ts";
import { TEXT_EXTENSIONS, toContent } from "./textEditor.ts";

const schema = getSchema(TEXT_EXTENSIONS);
const text = (words: string, ...marks: object[]) => ({ type: "text", text: words, ...(marks.length > 0 && { marks }) });
const mention = (id: string, label: string) => ({ type: "mention", attrs: { kind: "lore", id, label } });
const doc = (...content: object[]) => ({ type: "doc", content: [{ type: "paragraph", content }] });

function makeLore(id: string, title: string): LinkedLore {
  return { id, title, category: "other", is_public: false, project: { id: "p1", title: "The Long Road", is_public: false } };
}

// With the cursor at the end
function ask(...content: object[]) {
  const state = EditorState.create({ doc: schema.nodeFromJSON(doc(...content)) });
  return getMentionQuery({ selection: TextSelection.atEnd(state.doc) });
}

describe("getMentionQuery", () => {
  it("is what was typed after an @, spaces included", () => {
    expect(ask(text("She met @Iri"))).toEqual({ from: 9, to: 13, text: "Iri" });
    expect(ask(text("@"))?.text).toBe("");
    expect(ask(text("(@the old bri"))?.text).toBe("the old bri");
  });

  it("works without a space before it, as Chinese and Japanese are written", () => {
    expect(ask(text("他遇见了@伊"))?.text).toBe("伊");
    expect(ask(text("彼は＠イリ"))?.text).toBe("イリ");
  });

  it("begins again after another mention, or on a new line", () => {
    expect(ask(mention("7d0a", "Iria"), text("@br"))).toEqual({ from: 2, to: 5, text: "br" });
    expect(ask(text("One"), { type: "hardBreak" }, text("@br"))?.text).toBe("br");
    expect(ask(text("@"), mention("7d0a", "Iria"), text(" b"))).toBeNull();
  });

  it("is null in an address, in a link, and where nothing was typed for it", () => {
    const link = { type: "link", attrs: { href: "https://example.com" } };

    expect(ask(text("keeper@example"))).toBeNull();
    expect(ask(text("Meet me @ noon"))).toBeNull();
    expect(ask(text("example.com/@keeper", link))).toBeNull();
    expect(ask(text("No sign of it"))).toBeNull();
    expect(ask(text(`@${"a".repeat(101)}`))).toBeNull();
  });
});

describe("getMentionChoices", () => {
  const lore = [makeLore("a", "The Old Bridge"), makeLore("b", "Bridget"), makeLore("c", " "), makeLore("d", "Abridged")];
  const getTitles = (query: string) => getMentionChoices(lore, query).map(({ title }) => title);

  it("puts names first that begin with the letters", () => {
    expect(getTitles("BRID")).toEqual(["Bridget", "Abridged", "The Old Bridge"]);
    expect(getTitles("old ")).toEqual(["The Old Bridge"]);
    expect(getTitles("dragon")).toEqual([]);
  });

  it("lists every entry with a name after the @ alone", () => {
    expect(getTitles("")).toEqual(["Abridged", "Bridget", "The Old Bridge"]);
  });
});

describe("insertMention", () => {
  it("takes the place of the typed letters, in their format", () => {
    const bold = { type: "bold" };
    const editor = new Editor({ element: null, extensions: TEXT_EXTENSIONS, content: doc(text("Ask @iri", bold)) });
    const query = getMentionQuery({ selection: TextSelection.atEnd(editor.state.doc) });

    insertMention(editor, query ?? { from: 0, to: 0, text: "" }, makeLore("7d0a", "Iria"));
    expect(toContent(editor.getJSON())).toEqual(doc(text("Ask ", bold), { ...mention("7d0a", "Iria"), marks: [bold] }));
  });
});
