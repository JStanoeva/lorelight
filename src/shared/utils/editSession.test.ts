import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const stored = new Map<string, string>();
let isFull = false;

function stubStorage() {
  const target = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (isFull) throw new Error("QuotaExceededError");
      stored.set(key, value);
    },
    removeItem: (key: string) => void stored.delete(key),
  };
  vi.stubGlobal("sessionStorage", new Proxy(target, { ownKeys: () => [...stored.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }));
}

// A refresh forgets everything but the browser's storage
async function refresh() {
  vi.resetModules();
  return import("./editSession.ts");
}

beforeEach(() => {
  stored.clear();
  isFull = false;
  stubStorage();
});
afterEach(() => vi.unstubAllGlobals());

describe("editSession", () => {
  it("survives a refresh, each page on its own", async () => {
    const page = await refresh();
    page.writeSession("lore/bell", { start: "A" });
    page.writeSession("lore/tower", { start: "B" });
    page.writeSession("lore/bell", { print: "1" });

    const { readSession } = await refresh();
    expect(readSession("lore/bell")).toEqual({ start: "A", print: "1" });
    expect(readSession("lore/tower")).toEqual({ start: "B" });
    expect(readSession("lore/unknown")).toBeNull();
  });

  it("ends for good", async () => {
    const page = await refresh();
    page.writeSession("lore/bell", { start: "A" });
    page.endSession("lore/bell");
    expect(page.readSession("lore/bell")).toBeNull();
    expect((await refresh()).readSession("lore/bell")).toBeNull();
  });

  it("goes on without room in the browser, and leaves no older version behind there", async () => {
    const page = await refresh();
    page.writeSession("lore/bell", { start: "A" });
    isFull = true;
    page.writeSession("lore/bell", { start: "B" });
    expect(page.readSession("lore/bell")).toEqual({ start: "B" });
    expect((await refresh()).readSession("lore/bell")).toBeNull();
  });

  it("keeps cancelled words apart, and removes everything after a logout", async () => {
    const page = await refresh();
    page.writeSession("lore/bell", { start: "A" });
    page.keepCancelled("lore/bell", { title: "Bell", content: {} });
    page.endSession("lore/bell");
    expect(page.readCancelled("lore/bell")).toEqual({ title: "Bell", content: {} });

    const later = await refresh();
    later.writeSession("lore/tower", { start: "B" });
    later.removeSessions();
    expect([later.readCancelled("lore/bell"), later.readSession("lore/tower")]).toEqual([null, null]);
    expect(stored.size).toBe(0);
  });
});
