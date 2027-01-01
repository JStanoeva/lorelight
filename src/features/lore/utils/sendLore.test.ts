import { describe, expect, it } from "vitest";
import type { LoreDetails, ProjectLoreEntry } from "../services/loreService.ts";
import { followEntry, toLoreFormValues, withSavedChanges } from "./loreChanges.ts";
import type { LorePayload, LoreWork, SentWords } from "./loreChanges.ts";
import { sendLore } from "./sendLore.ts";
import type { LorePage } from "./sendLore.ts";
import { getStoredRows } from "./storedFields.ts";
import type { StoredField } from "./storedFields.ts";

const height = (value: string): StoredField => ({ id: "a", type: "detail", label: "Height", value });

const entry: LoreDetails = {
  id: "bell",
  author_id: "u1",
  project_id: "p1",
  folder_id: null,
  title: "The Thirteenth Bell",
  category: "location",
  excerpt: "",
  description: "",
  tags: [],
  image_url: null,
  hides_cover: false,
  is_public: false,
  created_at: "2026-12-01T00:00:00+00:00",
  updated_at: "v1",
  body: { version: 1, rows: [[{ id: "a", type: "detail", label: "Height", value: "40 m" }]] },
  whole: null,
  author: { id: "u1", username: "keeper", display_name: "The Keeper" },
  project: { id: "p1", title: "The Long Road", is_public: true, updated_at: "2026-12-01T00:00:00Z" },
  folder: null,
  appreciation_count: 0,
};

// A database with one entry, and the page that writes it
function setUp() {
  let stored: LoreDetails | null = entry;
  let version = 1;
  const rows = getStoredRows(entry);
  const page = {
    work: { values: toLoreFormValues(entry, rows), rows, savedEntry: entry, savedRows: rows } as LoreWork,
    sent: [] as SentWords[],
    isUnsure: false,
    isStopped: false,
    knowsReaders: true,
    requests: [] as LorePayload[],
    // Happens on the server before the next request arrives
    before: [] as (() => void)[],
    losesAnswer: false,
  };

  // Like the database: with new keys and a new date
  function store(changes: LorePayload) {
    if (!stored) return;
    const work = { ...page.work, savedEntry: stored };
    version += 1;
    stored = JSON.parse(JSON.stringify({ ...withSavedChanges(work, changes).savedEntry, updated_at: `v${version}` }));
  }

  const server = {
    async saveLore(over: LoreDetails, changes: LorePayload) {
      page.before.shift()?.();
      page.requests.push(changes);
      if (stored?.updated_at !== over.updated_at) return null;
      store(changes);
      if (page.losesAnswer) throw new TypeError("Failed to fetch");
      return stored as unknown as ProjectLoreEntry;
    },
    getLatestLore: async () => stored,
  };

  const live: LorePage = {
    getWork: () => page.work,
    getNameRule: () => ({ linkedLore: new Map(), wasPublic: false, willBePublic: false }),
    getSent: () => page.sent,
    setSent: (sent) => (page.sent = sent),
    onFollow: (latest, sent) => {
      page.work = followEntry(page.work, latest, sent);
      return page.knowsReaders;
    },
    isUnsure: () => page.isUnsure,
    isStopped: () => page.isStopped,
  };

  return {
    page,
    store,
    remove: () => (stored = null),
    getStored: () => stored,
    write: (value: string, title = page.work.values.title) =>
      (page.work = { ...page.work, rows: [[height(value)]], values: { ...page.work.values, title } }),
    send: (choice?: LorePayload) => sendLore(live, server, choice),
  };
}

describe("sendLore", () => {
  it("sends what has changed, and says over which version the next words go", async () => {
    const { page, write, send, getStored } = setUp();
    expect(await send()).toEqual({ type: "nothing", isSaved: false });
    expect(page.requests).toEqual([]);

    write("41 m", "The Bell");
    const answer = await send();
    expect(answer).toMatchObject({ type: "saved", work: { savedEntry: { title: "The Bell", updated_at: "v2" } } });
    expect(getStored()?.body).toEqual({ version: 1, rows: [[height("41 m")]] });

    // The answer has none of the words, but the page knows them
    if (answer.type === "saved") page.work = answer.work;
    expect(await send()).toEqual({ type: "nothing", isSaved: false });
  });

  it("goes on after a rename from somewhere else, which stays", async () => {
    const { page, store, write, send, getStored } = setUp();
    write("41 m");
    page.before.push(() => store({ title: "The Last Bell" }));

    expect(await send()).toMatchObject({ type: "saved", work: { savedEntry: { updated_at: "v3" } } });
    expect(page.requests).toHaveLength(2);
    expect(page.requests[1]).not.toHaveProperty("title");
    expect(getStored()).toMatchObject({ title: "The Last Bell", body: { rows: [[height("41 m")]] } });
  });

  it("never writes over other words, whoever wrote them", async () => {
    const { page, store, write, send, getStored } = setUp();
    write("41 m");
    page.before.push(() => store({ body: { version: 1, rows: [[{ ...height("39 m") }]] } as LorePayload["body"] }));

    expect(await send()).toMatchObject({ type: "newer", entry: { updated_at: "v2" } });
    expect(getStored()?.body).toEqual({ version: 1, rows: [[height("39 m")]] });
    expect(page.work.savedEntry).toBe(entry);
  });

  it("recognises its own words when the answer got lost", async () => {
    const { page, write, send, getStored } = setUp();
    page.losesAnswer = true;
    write("41 m", "The Bell");
    await expect(send()).rejects.toThrow();
    page.losesAnswer = false;
    expect(await send()).toEqual({ type: "nothing", isSaved: true });

    // With more words since then, and a request between them that never arrived
    page.losesAnswer = true;
    write("42 m", "The Bells");
    await expect(send()).rejects.toThrow();
    page.losesAnswer = false;
    page.before.push(() => {
      throw new TypeError("Failed to fetch");
    });
    write("43 m", "The Bells of");
    await expect(send()).rejects.toThrow();
    write("44 m", "The Bells of Ash");
    expect(await send()).toMatchObject({ type: "saved" });
    expect(getStored()).toMatchObject({ title: "The Bells of Ash", body: { rows: [[height("44 m")]] } });
  });

  it("still recognises them after a hundred more tries", async () => {
    const { page, write, send } = setUp();
    page.losesAnswer = true;
    write("41 m");
    await expect(send()).rejects.toThrow();
    write("42 m");
    page.before.push(...Array.from({ length: 150 }, () => () => {
      throw new TypeError("Failed to fetch");
    }));
    for (let count = 0; count < 150; count += 1) await expect(send()).rejects.toThrow();
    expect(page.sent).toHaveLength(2);
    page.losesAnswer = false;
    expect(await send()).toMatchObject({ type: "saved" });
  });

  it("doesn't ask about the same words when another tab has saved them", async () => {
    const { page, store, write, send } = setUp();
    write("41 m");
    page.before.push(() => store({ body: { version: 1, rows: [[height("41 m")]] } as LorePayload["body"] }));
    expect(await send()).toEqual({ type: "nothing", isSaved: true });
    expect(page.work.savedEntry.updated_at).toBe("v2");
  });

  it("looks up whether a choice has arrived when its answer got lost", async () => {
    const { page, send } = setUp();
    page.losesAnswer = true;
    await expect(send({ is_public: true })).rejects.toThrow();
    page.losesAnswer = false;
    expect(await send()).toEqual({ type: "nothing", isSaved: false });
    expect(page.work.savedEntry.is_public).toBe(false);

    page.isUnsure = true;
    expect(await send()).toEqual({ type: "nothing", isSaved: false });
    expect(page.work.savedEntry.is_public).toBe(true);
    expect(page.requests).toHaveLength(1);
  });

  it("sends a choice together with the words, also when it has to try again", async () => {
    const { page, store, write, send, getStored } = setUp();
    write("41 m");
    page.before.push(() => store({ category: "artifact" }));

    expect(await send({ is_public: true })).toMatchObject({ type: "saved", work: { savedEntry: { is_public: true } } });
    expect(getStored()).toMatchObject({ is_public: true, category: "artifact", body: { rows: [[height("41 m")]] } });
    expect(page.work.values.category).toBe("artifact");
  });

  it("asks before it publishes words from before the entry was public, but not when it gets private", async () => {
    const { page, store, write, send, getStored } = setUp();
    write("41 m");
    page.knowsReaders = false;
    page.before.push(() => store({ is_public: true }));
    expect(await send()).toMatchObject({ type: "newer", isNewlyPublic: true, entry: { is_public: true } });
    expect(getStored()?.body).toEqual(entry.body);

    page.before.push(() => store({ category: "artifact" }));
    expect(await send({ is_public: false })).toMatchObject({ type: "saved" });
    expect(getStored()).toMatchObject({ is_public: false, body: { rows: [[height("41 m")]] } });
  });

  it("knows when the entry is gone, and stops when somebody else has taken over", async () => {
    const gone = setUp();
    gone.write("41 m");
    gone.remove();
    expect(await gone.send()).toEqual({ type: "gone" });

    const stopped = setUp();
    stopped.write("41 m");
    stopped.page.before.push(() => (stopped.page.isStopped = true));
    expect(await stopped.send()).toEqual({ type: "stopped" });
  });

  it("gives up when the entry changes all the time", async () => {
    const { page, store, write, send } = setUp();
    write("41 m");
    page.before.push(...Array.from({ length: 9 }, (_, index) => () => store({ category: index % 2 ? "history" : "artifact" })));
    await expect(send()).rejects.toThrow("faster");
  });
});
