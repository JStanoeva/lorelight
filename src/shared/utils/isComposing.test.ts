import type { KeyboardEvent } from "react";
import { describe, expect, it } from "vitest";
import { isComposing } from "./isComposing.ts";

function press(isComposingNow: boolean, keyCode: number) {
  return { keyCode, nativeEvent: { isComposing: isComposingNow } } as KeyboardEvent;
}

describe("isComposing", () => {
  it("is true while letters are put together, in Safari too, which only says so with a key code", () => {
    expect(isComposing(press(true, 13))).toBe(true);
    expect(isComposing(press(false, 229))).toBe(true);
    expect(isComposing(press(false, 13))).toBe(false);
  });
});
