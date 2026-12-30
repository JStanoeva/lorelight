import { describe, expect, it } from "vitest";
import { splitField } from "./arrangeFields.ts";
import { changeFields, isUndoBlocked, startHistory } from "./fieldHistory.ts";
import type { FieldAction, FieldHistory, WordSource } from "./fieldHistory.ts";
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
