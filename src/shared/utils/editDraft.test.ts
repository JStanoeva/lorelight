import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getDraftKey,
  getUnsavedPages,
  hasDraft,
  readDraft,
  removeAllDrafts,
  removeDraft,
  writeDraft,
} from "./editDraft.ts";

const MINE = getDraftKey("me", "lore", "bell");
const draft = (title: string) => ({ title, content: { words: title } });

// Like the browser's own: what's stored are properties, the functions aren't
function createStorage(room = Infinity) {
  const storage: Record<string, string> = {};
  Object.defineProperties(storage, {
    getItem: { value: (key: string) => storage[key] ?? null },
    setItem: {
      value: (key: string, text: string) => {
        if (text.length > room) throw new Error("QuotaExceededError");
        storage[key] = text;
      },
    },
    removeItem: { value: (key: string) => delete storage[key] },
  });
  return storage;
}

beforeEach(() => vi.stubGlobal("localStorage", createStorage()));
afterEach(() => vi.unstubAllGlobals());

describe("drafts in the browser", () => {
  it("come back as they were written", () => {
    const id = writeDraft(MINE, draft("The Bell"));
    expect(readDraft(MINE)).toEqual({ id, version: 1, ...draft("The Bell") });
  });

  it("are one for each page and each account", () => {
    writeDraft(MINE, draft("The Bell"));
    writeDraft(getDraftKey("me", "lore", "tower"), draft("The Tower"));
    writeDraft(getDraftKey("me", "projects", "road"), draft("The Long Road"));
    writeDraft(getDraftKey("somebody", "lore", "bell"), draft("Not mine"));

    expect(getUnsavedPages("me")).toEqual([
      { title: "The Bell", path: "/lore/bell/edit" },
      { title: "The Tower", path: "/lore/tower/edit" },
      { title: "The Long Road", path: "/projects/road/edit" },
    ]);
  });

  it("all go when their writer logs out, and nothing else does", () => {
    localStorage.setItem("lorelight-sidebar", "open");
    writeDraft(MINE, draft("The Bell"));
    writeDraft(getDraftKey("me", "projects", "road"), draft("The Long Road"));
    writeDraft(getDraftKey("me-too", "lore", "bell"), draft("Not mine"));
    removeAllDrafts("me");

    expect(Object.keys(localStorage)).toEqual(["lorelight-sidebar", getDraftKey("me-too", "lore", "bell")]);
  });

  it("aren't removed for an older one, because another tab can have written since", () => {
    const older = writeDraft(MINE, draft("Words"));
    const newer = writeDraft(MINE, draft("Newer words"));
    removeDraft(MINE, older);
    removeDraft(MINE, null);
    expect(hasDraft(MINE)).toBe(true);

    removeDraft(MINE, newer);
    expect(hasDraft(MINE)).toBe(false);
  });

  it("count as none when something else stands there", () => {
    for (const text of ["", "{", "null", "7", "[]", '{"title":"The Bell"}', '{"id":"1","version":1}', '{"id":"1","version":2,"content":{}}']) {
      localStorage.setItem(MINE, text);
      expect(readDraft(MINE)).toBeNull();
      expect(getUnsavedPages("me")).toEqual([]);
    }
  });

  it("say so when there's no room for them, or storage is blocked", () => {
    vi.stubGlobal("localStorage", createStorage(10));
    expect(writeDraft(MINE, draft("The Bell"))).toBeNull();

    vi.stubGlobal("localStorage", undefined);
    expect(writeDraft(MINE, draft("The Bell"))).toBeNull();
    expect(readDraft(MINE)).toBeNull();
    expect(getUnsavedPages("me")).toEqual([]);
    expect(() => removeAllDrafts("me")).not.toThrow();
  });
});
