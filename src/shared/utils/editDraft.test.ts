import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  allowDraft,
  allowDrafts,
  forgetDraft,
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

beforeEach(() => {
  vi.stubGlobal("localStorage", createStorage());
  allowDrafts("me");
});
afterEach(() => vi.unstubAllGlobals());

describe("drafts in the browser", () => {
  it("come back as they were written", () => {
    const { id } = writeDraft(MINE, draft("The Bell"));
    expect(readDraft(MINE)).toEqual({ id, version: 1, ...draft("The Bell") });
  });

  it("are one for each page and each account", () => {
    writeDraft(MINE, draft("The Bell"));
    writeDraft(getDraftKey("me", "lore", "tower"), draft("The Tower"));
    writeDraft(getDraftKey("me", "projects", "road"), draft("The Long Road"));
    writeDraft(getDraftKey("me", "profile", "me"), draft("Your profile"));
    writeDraft(getDraftKey("somebody", "lore", "bell"), draft("Not mine"));

    expect(getUnsavedPages("me")).toEqual([
      { title: "The Bell", path: "/lore/bell/edit" },
      { title: "The Tower", path: "/lore/tower/edit" },
      { title: "The Long Road", path: "/projects/road/edit" },
      { title: "Your profile", path: "/profile/edit" },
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
    const older = writeDraft(MINE, draft("Words")).id;
    const newer = writeDraft(MINE, draft("Newer words")).id;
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

  it("stay in this tab when there's no room for them, or storage is blocked, and say so", () => {
    for (const storage of [createStorage(10), undefined]) {
      vi.stubGlobal("localStorage", storage);
      const { id, isKept } = writeDraft(MINE, draft("The Bell"));
      expect(isKept).toBe(false);
      expect(getUnsavedPages("me")).toEqual([{ title: "The Bell", path: "/lore/bell/edit" }]);

      removeDraft(MINE, id);
      expect(readDraft(MINE)).toBeNull();
      writeDraft(MINE, draft("The Bell"));
      removeAllDrafts("me");
      expect(getUnsavedPages("me")).toEqual([]);
      allowDrafts("me");
    }
  });

  it("go together with the last one that still had room", () => {
    const storage = createStorage();
    vi.stubGlobal("localStorage", storage);
    const { id } = writeDraft(MINE, draft("Words"));
    vi.stubGlobal("localStorage", Object.defineProperties(storage, {}));
    const setItem = vi.fn(() => {
      throw new Error("QuotaExceededError");
    });
    vi.stubGlobal("localStorage", { ...storage, getItem: (key: string) => storage[key] ?? null, setItem, removeItem: (key: string) => delete storage[key] });

    const longer = writeDraft(MINE, draft("More words"), id);
    expect(longer).toEqual({ id, isKept: false });
    expect(readDraft(MINE)?.title).toBe("More words");
    removeDraft(MINE, id);
    expect(readDraft(MINE)).toBeNull();
  });

  it("aren't written any more for something that was deleted, until it's opened again", () => {
    writeDraft(MINE, draft("The Bell"));
    forgetDraft(MINE);
    writeDraft(MINE, draft("The page that closes"));
    expect(hasDraft(MINE)).toBe(false);

    allowDraft(MINE);
    writeDraft(MINE, draft("The Bell"));
    expect(hasDraft(MINE)).toBe(true);
  });

  it("aren't written any more after a logout, until the same person logs in again", () => {
    removeAllDrafts("me");
    writeDraft(MINE, draft("Too late"));
    expect(hasDraft(MINE)).toBe(false);

    allowDrafts("me");
    writeDraft(MINE, draft("The Bell"));
    expect(hasDraft(MINE)).toBe(true);
  });
});
