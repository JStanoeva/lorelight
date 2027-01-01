import { describe, expect, it } from "vitest";
import type { ProjectDetails } from "../services/projectService.ts";
import { followProject, getProjectQuestion, hasWordsToSave } from "./projectDraft.ts";
import type { ProjectWork } from "./projectDraft.ts";
import { getSaveableChanges, toProjectFormValues, toProjectPayload } from "./projectValidation.ts";
import type { ProjectPayload, ProjectValues } from "./projectValidation.ts";
import { sendProject } from "./sendProject.ts";
import type { ProjectAnswer, ProjectPage } from "./sendProject.ts";

const project: ProjectDetails = {
  id: "p1",
  owner_id: "u1",
  title: "The Long Road",
  description: "A road.",
  cover_url: null,
  cover_art: null,
  genre: null,
  format: "novel",
  is_public: false,
  created_at: "2026-12-01T00:00:00+00:00",
  updated_at: "v1",
  owner: { id: "u1", username: "keeper", display_name: "The Keeper" },
};

// A database with one project, and the page that writes it
function setUp() {
  let stored: ProjectDetails | null = project;
  let version = 1;
  const start = toProjectFormValues(project);
  const page = {
    project,
    work: { before: start, values: start, start, sent: [] } as ProjectWork,
    hasReaders: false,
    isUnsure: false,
    isStopped: false,
    requests: [] as Partial<ProjectPayload>[],
    // Happens on the server before the next request arrives
    before: [] as (() => void)[],
    losesAnswer: false,
  };

  function store(changes: Partial<ProjectPayload>) {
    if (!stored) return;
    version += 1;
    stored = { ...stored, ...changes, updated_at: `v${version}` };
  }

  const server = {
    async saveProject(over: ProjectDetails, changes: Partial<ProjectPayload>) {
      page.before.shift()?.();
      page.requests.push(changes);
      if (stored?.updated_at !== over.updated_at) return null;
      store(changes);
      if (page.losesAnswer) throw new TypeError("Failed to fetch");
      return stored;
    },
    getLatestProject: async () => stored,
  };

  const live: ProjectPage = {
    getWork: () => ({ project: page.project, changes: getSaveableChanges(page.work.values, page.project) }),
    addSent: (changes) => (page.work = { ...page.work, sent: [...page.work.sent, changes] }),
    onFollow: (latest) => {
      const shown = toProjectPayload(page.work.values);
      page.work = followProject(page.work, latest);
      page.project = latest;
      const question = getProjectQuestion({ ...page.work, hasReaders: page.hasReaders }, latest);
      return question ?? (hasWordsToSave(page.work.values, shown) ? "news" : null);
    },
    isUnsure: () => page.isUnsure,
    isStopped: () => page.isStopped,
  };

  return {
    page,
    store,
    remove: () => (stored = null),
    getStored: () => stored,
    write: (values: Partial<ProjectValues>) =>
      (page.work = { ...page.work, values: { ...page.work.values, ...values } }),
    send: (choice?: Partial<ProjectPayload>) => sendProject(live, server, choice),
    // As the page does it
    adopt: (answer: ProjectAnswer) => {
      if (answer.type !== "saved") return;
      page.project = { ...page.project, ...answer.project };
      page.work = { ...page.work, before: toProjectFormValues(answer.project), sent: [] };
    },
  };
}

describe("sendProject", () => {
  it("sends only what has changed", async () => {
    const { page, write, send, adopt } = setUp();
    expect(await send()).toEqual({ type: "nothing", isSaved: false });
    write({ description: "A longer road." });
    const answer = await send();
    expect(answer).toMatchObject({ type: "saved", project: { description: "A longer road.", updated_at: "v2" } });
    expect(page.requests).toEqual([{ description: "A longer road." }]);
    adopt(answer);
    expect(await send()).toEqual({ type: "nothing", isSaved: false });
  });

  it("goes on after a change of something else, which stays", async () => {
    const { page, store, write, send, getStored } = setUp();
    write({ description: "Mine." });
    page.before.push(() => store({ title: "The Last Road", genre: "horror" }));
    expect(await send()).toMatchObject({ type: "saved" });
    expect(page.requests).toEqual([{ description: "Mine." }, { description: "Mine." }]);
    expect(getStored()).toMatchObject({ title: "The Last Road", genre: "horror", description: "Mine." });
  });

  it("asks before it writes over the same thing from somewhere else", async () => {
    const { page, store, write, send, getStored } = setUp();
    write({ description: "Mine.", genre: "horror" });
    page.before.push(() => store({ description: "Theirs." }));
    expect(await send()).toEqual({ type: "question" });
    expect(getStored()).toMatchObject({ description: "Theirs.", genre: null });
    expect(page.work.values.description).toBe("Mine.");
  });

  it("recognises its own words when only the answer got lost", async () => {
    const { page, write, send, getStored } = setUp();
    write({ description: "First." });
    page.losesAnswer = true;
    await expect(send()).rejects.toThrow("Failed to fetch");
    page.losesAnswer = false;
    page.isUnsure = true;
    expect(await send()).toEqual({ type: "nothing", isSaved: true });

    write({ description: "First. Second." });
    page.isUnsure = false;
    expect(await send()).toMatchObject({ type: "saved" });
    expect(getStored()?.description).toBe("First. Second.");
    // Cancel would still go back to the beginning
    expect(page.work.start.description).toBe("A road.");
  });

  it("looks up how it stands when an answer got lost and there's nothing more to send", async () => {
    const { page, store, send } = setUp();
    page.isUnsure = true;
    store({ is_public: true });
    expect(await send()).toEqual({ type: "nothing", isSaved: false });
    expect(page.project.is_public).toBe(true);
  });

  it("asks before words from the private time go to readers, but turns private at once", async () => {
    const { page, store, write, send, getStored } = setUp();
    write({ description: "Nobody has read this." });
    page.before.push(() => store({ is_public: true }));
    expect(await send()).toEqual({ type: "question" });
    expect(getStored()?.description).toBe("A road.");
    expect(await send({ is_public: false })).toMatchObject({ type: "saved", project: { is_public: false } });
  });

  it("never publishes what the page hasn't shown yet", async () => {
    const { page, store, send, getStored } = setUp();
    page.hasReaders = true;
    store({ description: "A secret from the phone." });
    expect(await send({ is_public: true })).toEqual({ type: "question" });
    expect(getStored()?.is_public).toBe(false);
    expect(page.work.values.description).toBe("A secret from the phone.");
    // Now it has
    expect(await send({ is_public: true })).toMatchObject({ type: "saved", project: { is_public: true } });
  });

  it("stops when the project was deleted, or the page was taken over", async () => {
    const gone = setUp();
    gone.write({ title: "The Last Road" });
    gone.remove();
    expect(await gone.send()).toEqual({ type: "gone" });

    const stopped = setUp();
    stopped.write({ title: "The Last Road" });
    stopped.page.before.push(() => (stopped.page.isStopped = true));
    expect(await stopped.send()).toEqual({ type: "stopped" });
  });

  it("gives up for now when the project never stands still", async () => {
    const { page, store, write, send } = setUp();
    write({ description: "Mine." });
    page.before = Array.from({ length: 9 }, (_, index) => () => store({ title: `Road ${index}` }));
    await expect(send()).rejects.toThrow("faster");
    expect(page.requests).toHaveLength(4);
  });

  // Two tabs that write at random, and both see what was saved in the end
  it("never loses a change from another tab without asking", async () => {
    let seed = 7;
    const random = (most: number) => (seed = (seed * 48271) % 2147483647) % most;
    const columns = ["description", "genre", "format", "cover_art"] as const;
    let questions = 0;

    for (let round = 0; round < 300; round += 1) {
      const { page, store, write, send, adopt, getStored } = setUp();
      let elsewhere: Partial<Record<(typeof columns)[number], string>> = {};
      for (let step = 0; step < 6; step += 1) {
        const [column, other] = [columns[random(4)], columns[random(4)]];
        write({ [column]: `here ${step}` });
        if (random(2)) page.before.push(() => {
          store({ [other]: `there ${step}` });
          elsewhere = { ...elsewhere, [other]: `there ${step}` };
        });
        const before = { ...page.project };
        const answer = await send();
        adopt(answer);
        if (answer.type === "question") {
          questions += 1;
          break;
        }

        // What the other tab changed is there, unless this page saw it first and wrote over it
        for (const [name, value] of Object.entries(elsewhere)) {
          const now = getStored()?.[name as (typeof columns)[number]];
          const wasSeen = before[name as (typeof columns)[number]] === value;
          if (now !== value) expect(wasSeen || now === `here ${step}`).toBe(true);
          if (now === `here ${step}`) expect(wasSeen).toBe(true);
          if (now !== value) delete elsewhere[name as (typeof columns)[number]];
        }
        page.before = [];
      }
    }
    expect(questions).toBeGreaterThan(50);
  });
});
