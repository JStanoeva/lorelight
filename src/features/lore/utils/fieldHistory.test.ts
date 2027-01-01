import { describe, expect, it } from "vitest";
import { splitField, withKeys } from "./arrangeFields.ts";
import { changeFields, isUndoBlocked, startHistory } from "./fieldHistory.ts";
import type { FieldAction, FieldHistory, WordSource } from "./fieldHistory.ts";
import { isHiddenField } from "./storedFields.ts";
import type { StoredField, StoredRow } from "./storedFields.ts";

const text = (id: string, content = `words of ${id}`): StoredField => ({ id, type: "text", content });
const show = (rows: StoredRow[]) => rows.map((row) => row.map(({ id }) => id).join(" "));
const getWords = ({ rows }: FieldHistory, id: string) => rows.flat().find((field) => field.id === id)?.content;

const write = (id: string, content: string, source?: WordSource): FieldAction => ({
  type: "change",
  id,
  changes: { content },
  source,
});
const addNew: FieldAction = { type: "insert", field: text("new", ""), point: { at: "start" } };
const undo: FieldAction = { type: "undo" };
const redo: FieldAction = { type: "redo" };
const run = (state: FieldHistory, ...actions: FieldAction[]) => actions.reduce(changeFields, state);

const start = () => startHistory([[text("a")], [text("b")], [text("c")]]);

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
    expect(after.past).toEqual([]);
  });

  it("takes back a removed field with its words", () => {
    const removed = run(start(), write("b", "written first"), { type: "remove", id: "b" });
    expect(show(removed.rows)).toEqual(["a", "c"]);
    expect(show(run(removed, undo).rows)).toEqual(["a", "b", "c"]);
    expect(getWords(run(removed, undo), "b")).toBe("written first");
  });

  it("never takes back words that were written after a move", () => {
    const state = run(
      start(),
      { type: "move", id: "c", step: "joinAbove" },
      write("a", "written after"),
      write("c", "this too"),
      undo,
    );

    expect(show(state.rows)).toEqual(["a", "b", "c"]);
    expect(getWords(state, "a")).toBe("written after");
    expect(getWords(state, "c")).toBe("this too");
  });

  it("takes back an added field, and brings it again", () => {
    const undone = run(start(), addNew, undo);
    expect(show(undone.rows)).toEqual(["a", "b", "c"]);
    expect(show(run(undone, redo).rows)).toEqual(["new", "a", "b", "c"]);
    expect(show(run(undone, redo, undo).rows)).toEqual(["a", "b", "c"]);
  });

  it("stops before it takes away words that were written since", () => {
    const written = run(start(), addNew, write("new", "a page of words"));
    expect(isUndoBlocked(written)).toBe(true);
    expect(run(written, undo)).toBe(written);

    // A move after that can be undone, but nothing before it
    const moved = run(written, { type: "move", id: "new", step: "down" }, undo);
    expect(show(moved.rows)).toEqual(["new", "a", "b", "c"]);
    expect(run(moved, undo)).toBe(moved);
  });

  it("stops before it joins two halves when one of them was written in", () => {
    const halves = splitField(text("a"), ["words", "of a"]);
    const split = run(start(), { type: "insert", field: text("new", ""), point: { at: "cursor", id: "a", halves } });
    expect(isUndoBlocked(run(split, write("a", "x")))).toBe(false);
    expect(isUndoBlocked(run(split, write(halves[1].id, "of a and more")))).toBe(true);
    expect(isUndoBlocked(run(split, write(halves[0].id, "")))).toBe(false);
  });

  it("stops before it takes away the field of new tags", () => {
    const added = run(start(), { type: "insert", field: { id: "t", type: "tags" }, point: { at: "end" } });
    const typed = run(added, { type: "typed", tagsText: "river" });
    expect(isUndoBlocked(typed)).toBe(true);
    expect(isUndoBlocked(run(typed, { type: "typed" }))).toBe(true);
    expect(isUndoBlocked(run(typed, { type: "typed", tagsText: "" }))).toBe(false);
    // They were there before their field came back
    const back = run(typed, { type: "remove", id: "t" }, { type: "insert", field: { id: "t2", type: "tags" }, point: { at: "end" } });
    expect(isUndoBlocked(back)).toBe(false);
  });

  it("doesn't stop for a picture or a link that was chosen since", () => {
    const image = run(start(), { type: "insert", field: { id: "p", type: "image" }, point: { at: "end" } });
    expect(isUndoBlocked(run(image, { type: "change", id: "p", changes: { url: "new", alt: "A bell" } }))).toBe(false);

    const link = run(start(), { type: "insert", field: { id: "l", type: "link", label: "One" }, point: { at: "end" } });
    expect(isUndoBlocked(run(link, { type: "change", id: "l", changes: { label: "Two" } }))).toBe(false);
  });

  it("finds words again that the text itself took back before its field went", () => {
    const words = [write("new", "a page"), write("new", "a page of words"), write("new", "a page", "undo"), write("new", "", "undo")];
    const undone = run(start(), addNew, ...words, undo);
    expect(show(undone.rows)).toEqual(["a", "b", "c"]);
    expect(getWords(run(undone, redo), "new")).toBe("a page of words");
  });

  it("finds them again in a field that stayed, and has it drawn anew", () => {
    const paired: FieldAction = { type: "move", id: "c", step: "joinAbove" };
    const undone = run(start(), paired, write("c", "more"), write("c", "words of c", "undo"), undo);
    expect(getWords(undone, "c")).toBe("words of c");

    const redone = run(undone, redo);
    expect(show(redone.rows)).toEqual(["a", "b c"]);
    expect(getWords(redone, "c")).toBe("more");
    expect(redone.versions).toEqual({ c: 1 });
    expect(redone.undone).toEqual({});
  });

  it("can't bring anything again once something new was written", () => {
    const removed: FieldAction = { type: "remove", id: "b" };
    const state = run(start(), removed, undo, write("b", "new words"));
    expect(run(state, redo)).toBe(state);

    const halves = splitField(text("a"), ["words", "of a"]);
    const split: FieldAction = { type: "insert", field: text("new", ""), point: { at: "cursor", id: "a", halves } };
    const joined = run(start(), split, undo, write("a", "words of a, and more"));
    expect(getWords(run(joined, redo), "a")).toBe("words of a, and more");
  });

  it("forgets words that were taken back once something else is written or arranged", () => {
    const moved: FieldAction = { type: "move", id: "a", step: "down" };
    const takenBack = [write("c", "more"), write("c", "words of c", "undo")];
    expect(getWords(run(start(), moved, ...takenBack, write("c", "other"), undo, redo), "c")).toBe("other");
    expect(getWords(run(start(), ...takenBack, moved, undo, redo), "c")).toBe("words of c");
  });

  it("puts a split text together again", () => {
    const [[whole]] = start().rows;
    const halves = splitField(whole, ["words", "of a"]);
    const split = run(start(), { type: "insert", field: text("new"), point: { at: "cursor", id: "a", halves } });
    expect(split.rows).toHaveLength(5);
    expect(run(split, undo).rows).toEqual(start().rows);
  });

  it("puts sizes and sides back, and nothing else", () => {
    const picture = { id: "p", type: "image", url: "old", width: 60, place: "center" };
    const state = run(
      startHistory([[picture], [text("a")]]),
      { type: "picture", id: "p", spot: "wrapEnd" },
      { type: "change", id: "p", changes: { url: "new" } },
      undo,
    );
    expect(state.rows[0][0]).toEqual({ ...picture, url: "new" });
    expect(run(state, redo).rows[0][0]).toEqual({ id: "p", type: "image", url: "new", width: 60, side: "end" });
  });

  it("counts a dragged corner as one step, and the next one as another", () => {
    const resize = (width: number, gesture: string): FieldAction => ({ type: "resize", id: "p", width, gesture });
    const state = run(startHistory([[{ id: "p", type: "image" }]]), resize(80, "1"), resize(60, "1"), resize(50, "2"), resize(40, "2"));

    expect(state.past).toHaveLength(2);
    expect(run(state, undo).rows[0][0].width).toBe(60);
    expect(run(state, undo, undo).rows[0][0]).toEqual({ id: "p", type: "image" });
  });

  it("takes back a colour without the words that were written since", () => {
    const state = run(start(), { type: "style", id: "a", styles: { tone: "rose" } }, write("a", "written after"), undo);
    expect(state.rows[0][0]).toEqual(text("a", "written after"));
    expect(run(state, redo).rows[0][0]).toEqual({ ...text("a", "written after"), tone: "rose" });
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

  it("knows whether the last thing was a step or words", () => {
    const moved = run(start(), write("a", "x"), { type: "move", id: "a", step: "down" });
    expect(moved.hasTyped).toBe(false);
    expect(run(moved, { type: "typed" }).hasTyped).toBe(true);
    // Before the move there were words
    expect(run(moved, undo).hasTyped).toBe(true);
  });

  it("does nothing when there's nothing to do", () => {
    const state = start();
    expect(run(state, undo, redo)).toBe(state);
    expect(run(state, { type: "move", id: "a", step: "up" })).toBe(state);
  });

  it("forgets what was undone as soon as something else is arranged, and very old steps", () => {
    const state = run(start(), { type: "move", id: "a", step: "down" }, undo, { type: "move", id: "c", step: "up" });
    expect(state.future).toEqual([]);

    const moves = Array.from({ length: 60 }, (_, index): FieldAction => ({ type: "move", id: "a", step: index % 2 ? "up" : "down" }));
    expect(run(start(), ...moves).past).toHaveLength(50);
  });
});

describe("Cancel", () => {
  const restart: FieldAction = { type: "restart" };

  it("goes back to the beginning, however much was changed", () => {
    const changed = run(start(), write("a", "new"), { type: "remove", id: "b" }, addNew, undo);
    const back = run(changed, restart);
    expect(back.rows).toEqual(start().rows);
    expect([back.past, back.future, back.hasTyped]).toEqual([[], [], false]);
    // Each text is drawn anew, with the words of back then
    expect(back.versions).toEqual({ a: 1, b: 1, c: 1 });
  });

  it("knows the beginning after a refresh too", () => {
    const refreshed = startHistory([[text("a", "new")]], start().rows);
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
    const undone = run(hide(moved, "a"), write("a", "secret"), undo);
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
    expect(isHidden(run(hide(divided, halves[1].id), write(halves[1].id, ""), undo), "b")).toBe(true);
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
    const cleared = run(startHistory([[date]]), { type: "replace", id: "d", field: { id: "d2", type: "date" } });
    expect(isHidden(run(hide(cleared, "d2"), undo), "d")).toBe(true);
  });

  it("hide the tags wherever they come back, because an entry has them only once", () => {
    const tags = (id: string): StoredField => ({ id, type: "tags" });
    const add = (id: string): FieldAction => ({ type: "insert", field: tags(id), point: { at: "end" } });
    const added = run(startHistory([[text("a")], [tags("t1")]]), { type: "remove", id: "t1" }, add("t2"));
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
    const content = { type: "doc" };
    const state = hide(startHistory([[{ id: "a", type: "text", content }]]), "a");
    expect(state.versions).toEqual({});

    const shown = showAgain(run(state, { type: "change", id: "a", changes: { content }, source: "undo" }), "a");
    expect(shown.versions).toEqual({ a: 1 });
    expect(shown.undone).toEqual({});
    // With the same object, its editor would come back with all it can still take back
    expect(find(shown, "a")?.content).toEqual(content);
    expect(find(shown, "a")?.content).not.toBe(content);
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
      let state = start();
      let count = 0;
      const secrets = new Set<string>();
      const readOpenWords = () =>
        state.rows.flat().filter((item) => !isHiddenField(item)).flatMap(({ content }) => String(content).split(" "));
      const getWordsOf = (id: string) => String(find(state, id)?.content ?? "").split(" ").filter(Boolean);
      state.rows.flat().forEach(({ id }) => {
        state = changeFields(state, write(id, `${id}1 ${id}2`));
      });

      for (let step = 0; step < 40; step += 1) {
        const fields = state.rows.flat();
        const field = fields[random(fields.length || 1)];
        const kind = random(12);
        count += 1;

        if (!field || kind < 3) state = changeFields(state, kind === 0 ? redo : undo);
        else if (kind === 3) {
          state = hide(state, field.id);
          // An open copy next to it is still there to read, also with a word that Ctrl+Y gives back to it
          const takenBack = Object.values(state.undone).flatMap(({ content }) => String(content).split(" "));
          const open = [...readOpenWords(), ...takenBack];
          getWordsOf(field.id).filter((word) => !open.includes(word)).forEach((word) => secrets.add(word));
        } else if (kind === 4) {
          state = showAgain(state, field.id);
          getWordsOf(field.id).forEach((word) => secrets.delete(word));
        } else if (kind === 5) {
          state = changeFields(state, write(field.id, [...getWordsOf(field.id), `w${count}`].join(" ")));
          if (isHiddenField(field)) secrets.add(`w${count}`);
        } else if (kind === 6) {
          const words = getWordsOf(field.id).slice(0, -1).join(" ");
          state = changeFields(state, write(field.id, words, random(2) ? "undo" : "typed"));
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
