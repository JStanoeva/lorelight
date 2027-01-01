import { describe, expect, it } from "vitest";
import { canStep, changeValues, startValues } from "./valueHistory.ts";
import type { ValueAction, ValueHistory } from "./valueHistory.ts";

interface Words {
  title: string;
  text: string;
  genre: string;
}

const START: Words = { title: "Bell Hall", text: "", genre: "fantasy" };

function change(history: ValueHistory<Words>, ...actions: ValueAction<Words>[]) {
  return actions.reduce<ValueHistory<Words>>(changeValues, history);
}

function type(name: keyof Words, value: string): ValueAction<Words> {
  return { type: "write", changes: { [name]: value }, typedIn: name };
}

describe("changeValues", () => {
  it("takes typed letters back together, until somebody pauses or goes on somewhere else", () => {
    const written = change(
      startValues(START),
      type("text", "A"),
      type("text", "A bell"),
      { type: "pause" },
      type("text", "A bell rings"),
      type("title", "The Bell Hall"),
    );
    const undone = change(written, { type: "undo" });
    expect(undone.values).toEqual({ ...START, text: "A bell rings" });
    expect(change(undone, { type: "undo" }).values.text).toBe("A bell");
    expect(change(undone, { type: "undo" }, { type: "undo" }).values).toEqual(START);
    expect(change(undone, { type: "redo" }).values).toEqual(written.values);
  });

  it("keeps a sentence that's typed and deleted at once", () => {
    const deleted = change(startValues(START), type("text", "A bell rings"), type("text", ""));
    expect(change(deleted, { type: "undo" }).values.text).toBe("A bell rings");

    // A keyboard that's still putting a word together replaces several letters
    const composed = change(startValues(START), type("text", "nihon"), {
      type: "write",
      changes: { text: "日本" },
      typedIn: "text",
      isComposing: true,
    });
    expect(change(composed, { type: "undo" }).values.text).toBe("");
  });

  it("takes every choice back on its own, and the same one again is no step", () => {
    const chosen = change(
      startValues(START),
      { type: "write", changes: { genre: "horror" } },
      { type: "write", changes: { genre: "mystery" } },
      { type: "undo" },
    );
    expect(chosen.values.genre).toBe("horror");
    expect(change(chosen, { type: "write", changes: { genre: "horror" } })).toBe(chosen);
    expect(canStep(chosen, "redo")).toBe(true);
    expect(canStep(change(chosen, { type: "write", changes: { genre: "epic" } }), "redo")).toBe(false);
  });

  it("passes over steps where nothing can be seen", () => {
    const back = change(startValues(START), type("text", "a"), type("text", ""));
    expect(canStep(back, "undo")).toBe(false);
    expect(change(back, { type: "undo" })).toBe(back);
  });

  it("follows what was changed somewhere else, in every step", () => {
    const written = change(startValues(START), type("text", "A bell"), { type: "pause" }, type("text", "A bell rings"));
    const rename: ValueAction<Words> = { type: "follow", follow: (step) => ({ ...step, title: "Tower" }) };
    const followed = change(written, { type: "undo" }, rename);
    expect(followed.values).toEqual({ ...START, title: "Tower", text: "A bell" });
    expect(change(followed, { type: "undo" }).values).toEqual({ ...START, title: "Tower" });
    expect(change(followed, { type: "redo" }).values).toEqual({ ...START, title: "Tower", text: "A bell rings" });
  });

  it("never comes back to an empty title", () => {
    const emptied = change(startValues(START), type("title", ""), { type: "pause" }, type("title", "Tower"));
    const restored = change(emptied, { type: "restore", name: "title", value: "Bell Hall" });
    expect(restored.values.title).toBe("Tower");
    expect(change(restored, { type: "undo" }).values.title).toBe("Bell Hall");
    expect(canStep(change(restored, { type: "undo" }), "undo")).toBe(false);
  });

  it("begins anew after Cancel, and keeps the last hundred steps", () => {
    const choices = Array.from({ length: 120 }, (_, index): ValueAction<Words> => ({
      type: "write",
      changes: { genre: `genre ${index}` },
    }));
    const written = change(startValues(START), ...choices);
    expect(written.past).toHaveLength(100);
    expect(change(written, { type: "restart", values: START })).toEqual(startValues(START));
  });
});
