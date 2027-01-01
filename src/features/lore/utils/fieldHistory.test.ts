import { describe, expect, it } from "vitest";
import { splitField, withKeys } from "./arrangeFields.ts";
import { canStep, changeFields, findChange, startHistory } from "./fieldHistory.ts";
import type { FieldAction, FieldHistory } from "./fieldHistory.ts";
import type { LoreValues } from "./loreValidation.ts";
import { isHiddenField } from "./storedFields.ts";
import type { StoredField, StoredRow } from "./storedFields.ts";

const VALUES: LoreValues = { title: "The Last Bell", category: "history", tagsText: "bells", image_url: "", hides_cover: false };
const text = (id: string, content = `words of ${id}`): StoredField => ({ id, type: "text", content });
const show = (rows: StoredRow[]) => rows.map((row) => row.map(({ id }) => id).join(" "));
const getWords = ({ rows }: FieldHistory, id: string) => rows.flat().find((field) => field.id === id)?.content;

// As somebody types it, and a pause afterwards
const write = (id: string, content: string): FieldAction[] => [
  { type: "change", id, changes: { content }, typedIn: "content" },
  { type: "pause" },
];
const writeTitle = (title: string): FieldAction[] => [{ type: "write", changes: { title }, typedIn: "title" }, { type: "pause" }];
const addNew: FieldAction = { type: "insert", field: text("new", ""), point: { at: "start" } };
const undo: FieldAction = { type: "undo" };
const redo: FieldAction = { type: "redo" };
const run = (state: FieldHistory, ...actions: (FieldAction | FieldAction[])[]) => actions.flat().reduce(changeFields, state);

const begin = (rows: StoredRow[], beginning?: StoredRow[]) => startHistory(rows, VALUES, beginning);
const start = () => begin([[text("a")], [text("b")], [text("c")]]);

const find = ({ rows }: FieldHistory, id: string) => rows.flat().find((field) => field.id === id);
const hide = (state: FieldHistory, id: string) => changeFields(state, { type: "hide", id });
const showAgain = (state: FieldHistory, id: string) =>
  changeFields(state, { type: "show", field: withKeys(find(state, id)!, { hidden: undefined }) });
const isHidden = (state: FieldHistory, id: string) => isHiddenField(find(state, id)!);

describe("changeFields", () => {
  it("changes the words of one field and leaves the others the same objects", () => {
    const before = start();
    const after = run(before, write("a", "new"));

    expect(getWords(after, "a")).toBe("new");
    expect(after.rows[1]).toBe(before.rows[1]);
  });

  it("takes back words, moves, the title and the cover in the order they were made", () => {
    const state = run(
      start(),
      write("a", "first"),
      { type: "move", id: "c", step: "up" },
      writeTitle("The First Bell"),
      { type: "write", changes: { image_url: "https://example.com/bell.webp" } },
      write("b", "last"),
    );
    const look = (now: FieldHistory) => [show(now.rows), getWords(now, "a"), getWords(now, "b"), now.values.title, now.values.image_url !== ""];
    const steps = [
      [["a", "b", "c"], "words of a", "words of b", "The Last Bell", false],
      [["a", "b", "c"], "first", "words of b", "The Last Bell", false],
      [["a", "c", "b"], "first", "words of b", "The Last Bell", false],
      [["a", "c", "b"], "first", "words of b", "The First Bell", false],
      [["a", "c", "b"], "first", "words of b", "The First Bell", true],
      [["a", "c", "b"], "first", "last", "The First Bell", true],
    ];

    let now = state;
    for (const step of steps.toReversed()) {
      expect(look(now)).toEqual(step);
      now = run(now, undo);
    }
    for (const step of steps) {
      expect(look(now)).toEqual(step);
      now = run(now, redo);
    }
  });

  it("counts what's typed without a pause as one step, and every other place as another", () => {
    const type = (id: string, content: string): FieldAction => ({ type: "change", id, changes: { content }, typedIn: "content" });
    const state = run(start(), type("a", "o"), type("a", "on"), type("a", "one"), type("b", "t"), type("b", "tw"), { type: "pause" }, type("b", "two"));
    expect(state.past).toHaveLength(3);
    expect(getWords(run(state, undo), "b")).toBe("tw");
    expect(getWords(run(state, undo, undo), "b")).toBe("words of b");
    expect(getWords(run(state, undo, undo), "a")).toBe("one");
    expect(run(state, undo, undo, undo).rows).toEqual(start().rows);

    // The lines of one field are places of their own
    const line = (key: string, value: string): FieldAction => ({ type: "change", id: "d", changes: { [key]: value }, typedIn: key });
    const detail = run(begin([[{ id: "d", type: "detail" }]]), line("label", "Age"), line("value", "30"));
    expect(run(detail, undo).rows).toEqual([[{ id: "d", type: "detail", label: "Age" }]]);
  });

  it("counts a choice as a step of its own, also in the middle of typing", () => {
    const type = (content: string): FieldAction => ({ type: "change", id: "a", changes: { content }, typedIn: "content" });
    const state = run(start(), type("bell"), { type: "change", id: "a", changes: { content: "BELL" } }, type("BELLS"));
    expect(getWords(run(state, undo), "a")).toBe("BELL");
    expect(getWords(run(state, undo, undo), "a")).toBe("bell");
  });

  it("takes back a removed field with its words", () => {
    const removed = run(start(), write("b", "written first"), { type: "remove", id: "b" });
    expect(show(removed.rows)).toEqual(["a", "c"]);
    expect(show(run(removed, undo).rows)).toEqual(["a", "b", "c"]);
    expect(getWords(run(removed, undo), "b")).toBe("written first");
  });

  it("takes back an added field after its words, and brings both again", () => {
    const written = run(start(), addNew, write("new", "a page of words"));
    expect(getWords(run(written, undo), "new")).toBe("");
    expect(show(run(written, undo, undo).rows)).toEqual(["a", "b", "c"]);
    expect(run(written, undo, undo, redo, redo).rows).toEqual(written.rows);
  });

  it("can't bring anything again once something new was written", () => {
    const state = run(start(), { type: "remove", id: "b" }, undo, write("b", "new words"));
    expect(run(state, redo)).toBe(state);
  });

  it("passes over a step that left nothing behind", () => {
    const state = run(start(), write("a", "first"), write("b", "x"), write("b", "words of b"));
    // Typed and deleted again in one go
    const typed = run(start(), write("a", "first"), { type: "change", id: "b", changes: { content: "words of b" }, typedIn: "content" });
    expect(getWords(run(typed, undo), "a")).toBe("words of a");
    expect(getWords(run(state, undo), "b")).toBe("x");

    const nothing = run(start(), { type: "write", changes: { title: VALUES.title }, typedIn: "title" });
    expect(canStep(nothing, "undo")).toBe(false);
    expect(changeFields(nothing, { type: "undo" })).toBe(nothing);
  });

  it("leaves alone what was changed outside of the page", () => {
    const state = run(start(), writeTitle("The First Bell"), { type: "write", changes: { category: "artifact" } });
    const followed = run(state, { type: "follow", follow: (values) => ({ ...values, title: "The Old Bell" }) });
    expect(followed.past).toHaveLength(2);
    expect(run(followed, undo).values).toEqual({ ...VALUES, title: "The Old Bell" });
    expect(run(followed, undo, undo).values).toEqual({ ...VALUES, title: "The Old Bell" });
    expect(run(state, { type: "follow", follow: (values) => values })).toBe(state);
  });

  it("gives an emptied title back, and never goes back to an empty one", () => {
    const emptied = run(start(), write("a", "first"), writeTitle(""), { type: "restoreTitle", title: VALUES.title });
    expect(emptied.values.title).toBe(VALUES.title);
    const undone = run(emptied, undo);
    expect([undone.values.title, getWords(undone, "a")]).toEqual([VALUES.title, "words of a"]);
  });

  it("puts a split text together again", () => {
    const [[whole]] = start().rows;
    const halves = splitField(whole, ["words", "of a"]);
    const split = run(start(), { type: "insert", field: text("new"), point: { at: "cursor", id: "a", halves } });
    expect(split.rows).toHaveLength(5);
    expect(run(split, undo).rows).toEqual(start().rows);
  });

  it("puts sizes and sides back", () => {
    const picture = { id: "p", type: "image", url: "old", width: 60, place: "center" };
    const state = run(begin([[picture], [text("a")]]), { type: "picture", id: "p", spot: "wrapEnd" }, { type: "change", id: "p", changes: { url: "new" } });
    expect(state.rows[0][0]).toEqual({ id: "p", type: "image", url: "new", width: 60, side: "end" });
    expect(run(state, undo).rows[0][0]).toEqual({ id: "p", type: "image", url: "old", width: 60, side: "end" });
    expect(run(state, undo, undo).rows[0][0]).toEqual(picture);
  });

  it("counts a dragged corner as one step, and the next one as another", () => {
    const resize = (width: number, gesture: string): FieldAction => ({ type: "resize", id: "p", width, gesture });
    const state = run(begin([[{ id: "p", type: "image" }]]), resize(80, "1"), resize(60, "1"), resize(50, "2"), resize(40, "2"));

    expect(state.past).toHaveLength(2);
    expect(run(state, undo).rows[0][0].width).toBe(60);
    expect(run(state, undo, undo).rows[0][0]).toEqual({ id: "p", type: "image" });
  });

  it("counts one slider as one step, and every choice as its own", () => {
    const style = (styles: object, gesture?: string): FieldAction => ({ type: "style", id: "a", styles, gesture });
    const lines = (value: number) => style({ spacing: { lines: value } }, "1 lines");
    const state = run(start(), lines(1.7), lines(1.8), style({ tone: "rose" }), style({ tone: "blue" }));

    expect(state.past).toHaveLength(3);
    expect(run(state, undo).rows[0][0].tone).toBe("rose");
    expect(run(state, undo, undo).rows[0][0]).toEqual({ ...text("a"), spacing: { lines: 1.8 } });
    expect(run(state, undo, undo, undo).rows).toEqual(start().rows);
  });

  it("does nothing when there's nothing to do", () => {
    const state = start();
    expect(run(state, undo, redo)).toBe(state);
    expect(run(state, { type: "move", id: "a", step: "up" })).toBe(state);
  });

  it("forgets what was undone as soon as something else is arranged, and very old steps", () => {
    const state = run(start(), { type: "move", id: "a", step: "down" }, undo, { type: "move", id: "c", step: "up" });
    expect(state.future).toEqual([]);

    const moves = Array.from({ length: 120 }, (_, index): FieldAction => ({ type: "move", id: "a", step: index % 2 ? "up" : "down" }));
    expect(run(start(), ...moves).past).toHaveLength(100);
  });
});

describe("Cancel", () => {
  const restart: FieldAction = { type: "restart", values: VALUES };

  it("goes back to the beginning, however much was changed", () => {
    const changed = run(start(), write("a", "new"), writeTitle("Other"), { type: "remove", id: "b" }, addNew, undo);
    const back = run(changed, restart);
    expect([back.rows, back.values]).toEqual([start().rows, VALUES]);
    expect([back.past, back.future]).toEqual([[], []]);
  });

  it("knows the beginning after a refresh too", () => {
    const refreshed = begin([[text("a", "new")]], start().rows);
    expect(run(refreshed, write("a", "newer"), restart).rows).toEqual(start().rows);
  });

  it("never shows what has been hidden since", () => {
    const secret = hide(run(start(), { type: "duplicate", id: "b", copyId: "b2" }), "b2");
    const back = run(secret, restart);
    // The first one is still read by others, and the words of the copy are in it
    expect(["a", "b", "c"].map((id) => isHidden(back, id))).toEqual([false, false, false]);
    expect(["a", "b", "c"].map((id) => isHidden(run(hide(start(), "b"), { type: "remove", id: "b" }, restart), id))).toEqual([
      false,
      true,
      false,
    ]);
  });
});

describe("hidden fields", () => {
  it("stay hidden when an older step is taken back", () => {
    const moved = run(start(), { type: "move", id: "c", step: "up" });
    const undone = run(hide(moved, "a"), write("a", "secret"), undo, undo);
    expect(show(undone.rows)).toEqual(["a", "b", "c"]);
    expect(isHidden(undone, "a")).toBe(true);
    expect(isHidden(run(undone, redo), "a")).toBe(true);
  });

  it("stay shown when an older step is taken back", () => {
    const state = hide(start(), "a");
    const undone = run(showAgain(run(state, { type: "move", id: "c", step: "up" }), "a"), undo);
    expect(isHidden(undone, "a")).toBe(false);
    expect("hidden" in find(undone, "a")!).toBe(false);
  });

  it("come back hidden after they were removed", () => {
    expect(isHidden(run(hide(start(), "a"), { type: "remove", id: "a" }, undo), "a")).toBe(true);
  });

  it("hide the field that comes back in their place", () => {
    const halves = splitField(text("b", "first second"), ["first", "second"]);
    const divided = run(start(), { type: "insert", field: text("new", ""), point: { at: "cursor", id: "b", halves } });
    expect(isHidden(run(hide(divided, halves[1].id), undo), "b")).toBe(true);
    // Its words can be gone by then
    expect(isHidden(run(hide(divided, halves[1].id), write(halves[1].id, ""), undo, undo), "b")).toBe(true);
    // Hiding the new field between them says nothing about the words around it
    expect(isHidden(run(hide(divided, "new"), undo), "b")).toBe(false);

    const replaced = run(start(), { type: "replace", id: "b", field: text("b2") });
    expect(isHidden(run(hide(replaced, "b2"), undo), "b")).toBe(true);
    expect(isHidden(run(hide(run(replaced, undo), "b"), redo), "b2")).toBe(true);
  });

  it("hide what was made from the same field, whichever of them is hidden", () => {
    const duplicate: FieldAction = { type: "duplicate", id: "a", copyId: "a2" };
    const copied = run(start(), duplicate);
    expect(isHidden(run(hide(run(copied, undo), "a"), redo), "a2")).toBe(true);
    expect(isHidden(run(hide(run(copied, { type: "remove", id: "a" }), "a2"), undo), "a")).toBe(true);
    // Both can be seen, so the other one is up to its writer
    expect(isHidden(hide(copied, "a"), "a2")).toBe(false);

    // A date that was taken away leaves an empty field
    const date = { id: "d", type: "date", value: "4 September 476" };
    const cleared = run(begin([[date]]), { type: "replace", id: "d", field: { id: "d2", type: "date" } });
    expect(isHidden(run(hide(cleared, "d2"), undo), "d")).toBe(true);
  });

  it("hide the tags wherever they come back, because an entry has them only once", () => {
    const tags = (id: string): StoredField => ({ id, type: "tags" });
    const add = (id: string): FieldAction => ({ type: "insert", field: tags(id), point: { at: "end" } });
    const added = run(begin([[text("a")], [tags("t1")]]), { type: "remove", id: "t1" }, add("t2"));
    expect(isHidden(run(hide(added, "t2"), undo, undo), "t1")).toBe(true);
    expect(isHidden(run(hide(run(added, undo, undo), "t1"), redo, redo), "t2")).toBe(true);
  });

  it("take over what was hidden in another tab, with everything made from it here", () => {
    const state = run(start(), { type: "duplicate", id: "a", copyId: "a2" }, { type: "remove", id: "b" });
    const hidden = changeFields(state, { type: "hideAll", fields: [text("a"), text("b"), text("unknown")], shown: [] });
    expect(["a", "a2", "c"].map((id) => isHidden(hidden, id))).toEqual([true, true, false]);
    expect(find(hidden, "c")).toBe(find(state, "c"));
    expect(isHidden(run(hidden, undo), "b")).toBe(true);
  });

  it("leave a field alone that others can read in the other tab", () => {
    const state = run(start(), { type: "duplicate", id: "a", copyId: "a2" });
    const hidden = changeFields(state, { type: "hideAll", fields: [text("a2")], shown: [text("a")] });
    expect(["a", "a2"].map((id) => isHidden(hidden, id))).toEqual([false, true]);
    expect(isHiddenField(hidden.beginning.flat()[0])).toBe(false);
  });

  it("come back with Ctrl+Y exactly as they were, unless something was hidden meanwhile", () => {
    const halves = splitField(find(start(), "b")!, ["one", "two"]);
    const divided = changeFields(start(), { type: "insert", field: text("new", ""), point: { at: "cursor", id: "b", halves } });
    const goneBack = run(hide(divided, halves[0].id), undo);
    const getHidden = (state: FieldHistory) => state.rows.flat().filter(isHiddenField).map(({ id }) => id);

    expect(getHidden(goneBack)).toEqual(["b"]);
    expect(getHidden(run(goneBack, redo))).toEqual([halves[0].id]);
    expect(getHidden(run(goneBack, redo, undo, redo))).toEqual([halves[0].id]);
    expect(getHidden(run(hide(showAgain(goneBack, "b"), "b"), redo))).toEqual(halves.map(({ id }) => id));
  });

  it("forget what was taken out of them as soon as they're shown", () => {
    const secret = run(hide(start(), "a"), write("a", "secret"), write("a", "open"), { type: "style", id: "a", styles: { tone: "rose" } });
    const shown = run(showAgain(secret, "a"), write("a", "more"));
    const seen = [undo, undo, undo, undo].map((_, index) => find(run(shown, ...Array(index + 1).fill(undo)), "a"));
    expect(seen).toEqual([text("a", "open"), text("a", "open"), text("a", "open"), text("a", "open")].map((field, index) => (index === 0 ? { ...field, tone: "rose" } : field)));

    const taken = run(secret, undo, undo);
    expect(getWords(taken, "a")).toBe("secret");
    expect(getWords(run(showAgain(run(taken, undo), "a"), redo, redo, redo), "a")).toBe("words of a");
  });

  it("don't come back in a copy that others still read", () => {
    const copied = run(start(), { type: "duplicate", id: "a", copyId: "a2" }, write("a2", "open"));
    const hidden = run(hide(copied, "a"), undo);
    // The step before the copy, because its words from back then are hidden now
    expect(show(hidden.rows)).toEqual(["a", "b", "c"]);
    expect(isHidden(hidden, "a")).toBe(true);
  });

  it("forget the tags that were taken out of them", () => {
    const writeTags = (tagsText: string): FieldAction[] => [{ type: "write", changes: { tagsText }, typedIn: "tagsText" }, { type: "pause" }];
    const hidden = run(hide(begin([[{ id: "t", type: "tags" }], [text("a")]]), "t"), writeTags("bells, traitor"), writeTags("bells, iron"));
    expect(run(hidden, undo).values.tagsText).toBe("bells, traitor");
    const shown = run(showAgain(hidden, "t"), writeTags("bells, iron, old"));
    expect([1, 2, 3].map((count) => run(shown, ...Array(count).fill(undo)).values.tagsText)).toEqual(Array(3).fill("bells, iron"));
  });

  // Whatever is done, in any order: hidden words can only be read again after a field that has them
  // was shown
  it("never show themselves", () => {
    let seed = 7;
    const random = (count: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % count;
    };

    for (let round = 0; round < 400; round += 1) {
      let state = begin(["a", "b", "c"].map((id) => [text(id, `${id}1 ${id}2`)]));
      let count = 0;
      const secrets = new Set<string>();
      const readOpenWords = () =>
        state.rows.flat().filter((item) => !isHiddenField(item)).flatMap(({ content }) => String(content).split(" "));
      const getWordsOf = (id: string) => String(find(state, id)?.content ?? "").split(" ").filter(Boolean);

      for (let step = 0; step < 40; step += 1) {
        const fields = state.rows.flat();
        const field = fields[random(fields.length || 1)];
        const kind = random(12);
        count += 1;

        if (!field || kind < 3) state = changeFields(state, kind === 0 ? redo : undo);
        else if (kind === 3) {
          state = hide(state, field.id);
          // An open copy next to it is still there to read
          const open = readOpenWords();
          getWordsOf(field.id).filter((word) => !open.includes(word)).forEach((word) => secrets.add(word));
        } else if (kind === 4) {
          state = showAgain(state, field.id);
          getWordsOf(field.id).forEach((word) => secrets.delete(word));
        } else if (kind === 5) {
          state = run(state, write(field.id, [...getWordsOf(field.id), `w${count}`].join(" ")));
          if (isHiddenField(field)) secrets.add(`w${count}`);
        } else if (kind === 6) {
          const words = getWordsOf(field.id).slice(0, -1).join(" ");
          state = run(state, write(field.id, words));
        } else if (kind === 7) {
          const words = getWordsOf(field.id);
          const halves = splitField(field, [words.slice(0, 1).join(" "), words.slice(1).join(" ")]);
          state = changeFields(state, { type: "insert", field: text(`n${count}`, ""), point: { at: "cursor", id: field.id, halves } });
        } else if (kind === 8) {
          state = changeFields(state, { type: "replace", id: field.id, field: { ...field, id: `r${count}` } });
        } else if (kind === 9) state = changeFields(state, { type: "remove", id: field.id });
        else if (kind === 10) state = changeFields(state, { type: "duplicate", id: field.id, copyId: `c${count}` });
        else state = changeFields(state, { type: "move", id: field.id, step: "up" });

        expect(readOpenWords().filter((word) => secrets.has(word))).toEqual([]);
      }
    }
  });
});

describe("findChange", () => {
  it("is the line or the text where the words of two steps differ", () => {
    const written = run(start(), write("b", "x"));
    expect(findChange(written, run(written, undo))).toEqual({ id: "b", line: "content", before: "x", after: "words of b" });

    const renamed = run(start(), writeTitle("The First Bell"));
    expect(findChange(renamed, run(renamed, undo))).toEqual({
      line: "title",
      before: "The First Bell",
      after: "The Last Bell",
    });
  });

  it("has no line when only the look has changed, and is null when a field has moved", () => {
    const styled = run(start(), { type: "style", id: "b", styles: { textAlign: "center" } });
    expect(findChange(styled, run(styled, undo))).toEqual({ id: "b" });
    const moved = run(start(), { type: "move", id: "b", step: "up" });
    expect(findChange(moved, run(moved, undo))).toBeNull();
  });
});

describe("the steps of Ctrl+Z", () => {
  it("can be forgotten, and the entry stays as it is", () => {
    const state = run(hide(start(), "b"), write("a", "secret"), write("a", "open"), write("c", "new"), undo);
    const forgotten = run(state, { type: "forgetSteps" });

    expect([canStep(state, "undo"), canStep(state, "redo")]).toEqual([true, true]);
    expect([canStep(forgotten, "undo"), canStep(forgotten, "redo")]).toEqual([false, false]);
    expect(forgotten).toMatchObject({ rows: state.rows, values: state.values, beginning: state.beginning });
    expect(getWords(run(forgotten, write("a", "more"), undo, undo), "a")).toBe("open");
  });

  const type = (id: string, ...words: string[]): FieldAction[] =>
    words.map((content) => ({ type: "change", id, changes: { content }, typedIn: "content" }));

  it("keep a sentence that was deleted right after it was typed", () => {
    const state = run(start(), type("a", "One", "One bell", "", "T", "Two"));
    expect(getWords(run(state, undo), "a")).toBe("One bell");
    expect(getWords(run(state, undo, undo), "a")).toBe("words of a");

    const renamed = run(start(), { type: "write", changes: { title: "Bells" }, typedIn: "title" });
    const emptied = run(renamed, { type: "write", changes: { title: "" }, typedIn: "title" });
    expect(run(emptied, undo).values.title).toBe("Bells");
  });

  it("take letters that go one by one as one step, and a word that a keyboard is still putting together", () => {
    const state = run(start(), type("a", "words of ", "words of", "words o"));
    expect(getWords(run(state, undo), "a")).toBe("words of a");

    const composed = run(start(), type("a", "words of a とうきょう"), {
      type: "change", id: "a", changes: { content: "words of a 東京" }, typedIn: "content", isComposing: true,
    });
    expect(getWords(run(composed, undo), "a")).toBe("words of a");
  });

  it("take deleted lines as one step too, as long as the letters go one by one", () => {
    const lines = (...words: string[]) => ({
      type: "doc",
      content: words.map((word) => ({ type: "paragraph", ...(word && { content: [{ type: "text", text: word }] }) })),
    });
    const state = begin([[{ id: "a", type: "text", content: lines("One", "b", "c") }]]);
    const shorter = [lines("One", "b", ""), lines("One", "b"), lines("One", ""), lines("One"), lines("On")];
    const deleted = run(
      state,
      shorter.map((content) => ({ type: "change", id: "a", changes: { content }, typedIn: "content" })),
    );
    expect(deleted.past).toHaveLength(1);

    const cut = run(deleted, { type: "change", id: "a", changes: { content: lines("") }, typedIn: "content" });
    expect(cut.past).toHaveLength(1);
    const pasted = run(state, { type: "change", id: "a", changes: { content: lines("One more line") }, typedIn: "content" });
    expect(run(pasted, { type: "change", id: "a", changes: { content: lines("") }, typedIn: "content" }).past).toHaveLength(2);
  });

  it("aren't lost for Ctrl+Y by choosing what's chosen already", () => {
    const state = run(start(), write("a", "new"), undo);
    const same: FieldAction[] = [
      { type: "change", id: "a", changes: { content: "words of a" } },
      { type: "write", changes: { title: VALUES.title } },
      { type: "style", id: "a", styles: { textAlign: undefined } },
      { type: "move", id: "a", step: "up" },
    ];
    same.forEach((action) => expect(getWords(run(state, action, redo), "a")).toBe("new"));
  });

  it("don't count when only the keys of the stored words have changed places", () => {
    const state = begin([[{ id: "a", type: "text", content: { type: "doc", text: "One" } }]]);
    const typed = run(state, { type: "change", id: "a", changes: { content: { text: "One", type: "doc" } }, typedIn: "content" });
    expect(canStep(typed, "undo")).toBe(false);
  });
});
