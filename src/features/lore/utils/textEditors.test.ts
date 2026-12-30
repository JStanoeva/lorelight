import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TEXT_EXTENSIONS, toContent } from "./textEditor.ts";
import { createTextEditors } from "./textEditors.ts";

const OPTIONS = { element: null, extensions: TEXT_EXTENSIONS };
const makeText = (words: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: words }] }],
});

describe("createTextEditors", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("finds the editor of a text again, as long as nothing else has changed its words", () => {
    const editors = createTextEditors();
    const content = makeText("One");
    const editor = editors.open("a", content, OPTIONS);
    expect(editors.open("a", content, OPTIONS)).toBe(editor);
    expect(editors.open("b", content, OPTIONS)).not.toBe(editor);

    editor.commands.insertContentAt(4, { type: "text", text: " bell" });
    const written = toContent(editor.getJSON());
    editors.remember("a", written);
    expect(editors.open("a", written, OPTIONS)).toBe(editor);

    const other = editors.open("a", content, OPTIONS);
    expect(other).not.toBe(editor);
    expect(toContent(other.getJSON())).toEqual(content);
  });

  it("closes them all with the page, but not when the page is entered again at once", () => {
    const editors = createTextEditors();
    const destroy = vi.spyOn(editors.open("a", makeText("One"), OPTIONS), "destroy");

    editors.close();
    editors.stayOpen();
    vi.runAllTimers();
    expect(destroy).not.toHaveBeenCalled();

    editors.close();
    vi.runAllTimers();
    expect(destroy).toHaveBeenCalledOnce();
  });
});
