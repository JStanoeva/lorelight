import { afterEach, describe, expect, it, vi } from "vitest";
import { getShortcutName, isShortcut } from "./isShortcut.ts";

const press = (key: string, code: string, more = {}) => ({
  key, code, ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, ...more,
});

describe("isShortcut", () => {
  it("takes Ctrl or ⌘ with the letter, and nothing else beside it", () => {
    expect(isShortcut(press("z", "KeyZ"), "z")).toBe(true);
    expect(isShortcut(press("z", "KeyZ", { ctrlKey: false, metaKey: true }), "z")).toBe(true);
    expect(isShortcut(press("z", "KeyZ", { ctrlKey: false }), "z")).toBe(false);
    expect(isShortcut(press("z", "KeyZ", { altKey: true }), "z")).toBe(false);
    expect(isShortcut(press("Z", "KeyZ", { shiftKey: true }), "z")).toBe(false);
    expect(isShortcut(press("Z", "KeyZ", { shiftKey: true }), "z", true)).toBe(true);
  });

  it("goes by the letter where keys have moved, and by the key in another script", () => {
    // A German keyboard has Y where others have Z
    expect(isShortcut(press("z", "KeyY"), "z")).toBe(true);
    expect(isShortcut(press("y", "KeyZ"), "z")).toBe(false);
    expect(isShortcut(press("з", "KeyZ"), "z")).toBe(true);
  });
});

describe("getShortcutName", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("names the key that the device has", () => {
    vi.stubGlobal("navigator", { platform: "Win32" });
    expect(getShortcutName("Z")).toBe("Ctrl + Z");
    vi.stubGlobal("navigator", { platform: "MacIntel" });
    expect(getShortcutName("Z")).toBe("⌘ Z");
  });
});
