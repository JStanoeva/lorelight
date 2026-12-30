import { describe, expect, it } from "vitest";
import { getListPlace, getToolbarPlace } from "./toolbarPlace.ts";

const VIEW = { top: 80, bottom: 800, left: 0, right: 1000 };
const SIZE = { width: 300, height: 40 };
const words = (top: number, bottom = top + 20, left = 400, right = 500) => ({ top, bottom, left, right });

describe("getToolbarPlace", () => {
  it("stands over the middle of the words", () => {
    expect(getToolbarPlace(words(400), SIZE, VIEW)).toEqual({ left: 300, top: 352 });
  });

  it("goes under them where nothing fits above, or on a phone", () => {
    expect(getToolbarPlace(words(100), SIZE, VIEW)?.top).toBe(128);
    expect(getToolbarPlace(words(400), SIZE, VIEW, true)?.top).toBe(428);
    expect(getToolbarPlace(words(770), SIZE, VIEW, true)?.top).toBe(722);
  });

  it("stays inside of the window", () => {
    expect(getToolbarPlace(words(400, 420, 0, 40), SIZE, VIEW)?.left).toBe(6);
    expect(getToolbarPlace(words(400, 420, 960, 1000), SIZE, VIEW)?.left).toBe(694);
    expect(getToolbarPlace(words(20, 2000), SIZE, VIEW)?.top).toBe(80);
    expect(getToolbarPlace(words(20, 2000), SIZE, VIEW, true)?.top).toBe(754);
  });

  it("is null once the words have been scrolled away", () => {
    expect(getToolbarPlace(words(10), SIZE, VIEW)).toBeNull();
    expect(getToolbarPlace(words(810), SIZE, VIEW)).toBeNull();
  });
});

describe("getListPlace", () => {
  const LIST = { width: 295, height: 240 };

  it("stands under the line, and in a table over it", () => {
    expect(getListPlace(words(400), LIST, VIEW)).toEqual({ left: 388, top: 426, height: 240 });
    expect(getListPlace(words(400), LIST, VIEW, true)).toEqual({ left: 388, top: 143, height: 240 });
  });

  it("changes the side where there's more room, and gets lower when it has to", () => {
    expect(getListPlace(words(700), LIST, VIEW)).toMatchObject({ top: 454, height: 240 });
    expect(getListPlace(words(120), LIST, VIEW, true)).toMatchObject({ top: 157, height: 240 });
    expect(getListPlace(words(150), LIST, { ...VIEW, bottom: 300 })).toMatchObject({ top: 176, height: 118 });
  });

  it("stays inside of the window, and goes away with its line", () => {
    expect(getListPlace(words(400, 420, 2), LIST, VIEW)?.left).toBe(6);
    expect(getListPlace(words(400, 420, 990), LIST, VIEW)?.left).toBe(699);
    expect(getListPlace(words(10), LIST, VIEW)).toBeNull();
  });
});
