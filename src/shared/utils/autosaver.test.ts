import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAutosaver, saveEverything, stopSaving, stopSavingOf, waitForSave } from "./autosaver.ts";
import type { SaveResult, SaveStatus } from "./autosaver.ts";

const listeners = new Set<() => void>();
const goOnline = () => listeners.forEach((listener) => listener());

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", {
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  });
});

afterEach(async () => {
  stopSaving();
  // A request that's still on its way would hold up the next test
  await vi.runAllTimersAsync();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// A page with words, and a server that takes `answerMs` for each request
function start({ key = "bell", answerMs = 0 } = {}) {
  const page = { words: "", sent: [] as string[], status: "" as SaveStatus, result: "saved" as SaveResult, inFlight: 0, most: 0 };
  const saver = createAutosaver({
    key,
    onStatus: (status) => {
      page.status = status;
    },
    save: async () => {
      page.sent.push(page.words);
      page.inFlight += 1;
      page.most = Math.max(page.most, page.inFlight);
      if (answerMs) await new Promise((done) => setTimeout(done, answerMs));
      page.inFlight -= 1;
      return page.result;
    },
  });
  const write = (words: string) => {
    page.words = words;
    saver.change();
  };
  return { page, saver, write };
}

describe("createAutosaver", () => {
  it("saves five seconds after the last change", async () => {
    const { page, write } = start();
    write("A");
    await vi.advanceTimersByTimeAsync(4000);
    write("A bell");
    await vi.advanceTimersByTimeAsync(4900);
    expect(page.sent).toEqual([]);
    expect(page.status).toBe("waiting");

    await vi.advanceTimersByTimeAsync(200);
    expect(page.sent).toEqual(["A bell"]);
    expect(page.status).toBe("saved");
  });

  it("doesn't wait longer than thirty seconds for a pause", async () => {
    const { page, write } = start();
    for (let second = 0; second < 35; second += 1) {
      write(`word ${second}`);
      await vi.advanceTimersByTimeAsync(1000);
    }
    expect(page.sent).toHaveLength(1);
  });

  it("sends one request at a time, and what was written meanwhile goes into the next one", async () => {
    const { page, write } = start({ answerMs: 3000 });
    write("one");
    await vi.advanceTimersByTimeAsync(6000);
    write("one two");
    await vi.advanceTimersByTimeAsync(2500);
    expect(page.sent).toEqual(["one"]);
    expect(page.status).toBe("waiting");

    await vi.advanceTimersByTimeAsync(10_000);
    expect(page.sent).toEqual(["one", "one two"]);
    expect(page.status).toBe("saved");
    expect(page.most).toBe(1);
  });

  it("never says saved for words the server hasn't got", async () => {
    const { page, write } = start({ answerMs: 1000 });
    write("one");
    await vi.advanceTimersByTimeAsync(5500);
    write("two");
    await vi.advanceTimersByTimeAsync(1000);
    expect(page.status).toBe("waiting");
  });

  it("tries again after a failure, less and less often", async () => {
    const { page, write } = start();
    page.result = "failed";
    write("offline");
    await vi.advanceTimersByTimeAsync(5000);
    expect(page.status).toBe("failed");
    await vi.advanceTimersByTimeAsync(5000);
    expect(page.sent).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(14_000);
    expect(page.sent).toHaveLength(2);

    page.result = "saved";
    await vi.advanceTimersByTimeAsync(1000);
    expect(page.sent).toHaveLength(3);
    expect(page.status).toBe("saved");
  });

  it("goes on failing quietly while somebody writes, and sends everything once it's online", async () => {
    const { page, write } = start();
    page.result = "failed";
    write("one");
    await vi.advanceTimersByTimeAsync(5000);
    write("one two");
    expect(page.status).toBe("failed");

    page.result = "saved";
    goOnline();
    await vi.advanceTimersByTimeAsync(0);
    expect(page.sent.at(-1)).toBe("one two");
    expect(page.status).toBe("saved");
  });

  it("saves at once when it's urgent", async () => {
    const { page, saver } = start();
    page.words = "hidden";
    saver.change(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(page.sent).toEqual(["hidden"]);
  });

  it("stays urgent when somebody writes on right after it", async () => {
    const { page, saver, write } = start();
    saver.change(true);
    write("hidden, and one more word");
    await vi.advanceTimersByTimeAsync(0);
    expect(page.sent).toEqual(["hidden, and one more word"]);
  });

  it("answers a flush only when everything is saved, also what came during a request", async () => {
    const { page, saver, write } = start({ answerMs: 1000 });
    write("one");
    await vi.advanceTimersByTimeAsync(5500);
    write("one two");
    const flushed = saver.flush();
    await vi.advanceTimersByTimeAsync(1600);
    expect(await flushed).toBe("saved");
    expect(page.sent).toEqual(["one", "one two"]);
  });

  it("answers a flush with the failure, without trying forever", async () => {
    const { page, saver, write } = start();
    page.result = "failed";
    write("one");
    const flushed = saver.flush();
    await vi.advanceTimersByTimeAsync(0);
    expect(await flushed).toBe("failed");
    expect(page.sent).toHaveLength(1);
  });

  it("knows after a flush that something is only kept here", async () => {
    const { page, saver, write } = start();
    page.result = "kept";
    write("a title that's too long");
    await vi.advanceTimersByTimeAsync(5000);
    expect(await saver.flush()).toBe("kept");
    expect(page.sent).toHaveLength(1);
  });

  it("goes back to nothing when the words are the old ones again", async () => {
    const { page, write } = start();
    page.result = "nothing";
    write("");
    await vi.advanceTimersByTimeAsync(5000);
    expect(page.status).toBe("");
  });

  it("saves what's open when its page is left, and what's still on its way after that", async () => {
    const { page, saver, write } = start({ answerMs: 1000 });
    write("one");
    await vi.advanceTimersByTimeAsync(5500);
    write("one two");
    saver.leave();
    expect(saver.isBusy()).toBe(true);
    await vi.advanceTimersByTimeAsync(1600);
    expect(page.sent).toEqual(["one", "one two"]);
    expect(saver.isBusy()).toBe(false);
  });

  it("still saves what was chosen right before its page was left", async () => {
    const { page, saver } = start();
    saver.leave();
    page.words = "private";
    saver.change(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(page.sent).toEqual(["private"]);

    const second = start();
    expect([saver.isReplaced(), second.saver.isReplaced()]).toEqual([true, false]);
    saver.change(true);
    await vi.advanceTimersByTimeAsync(5000);
    expect(page.sent).toEqual(["private"]);
    second.saver.stop();
    expect([saver.isReplaced(), listeners.size]).toEqual([false, 0]);
  });

  it("goes on trying after its page was left without a connection", async () => {
    const { page, saver, write } = start();
    page.result = "failed";
    write("one");
    saver.leave();
    await vi.advanceTimersByTimeAsync(0);
    page.result = "saved";
    goOnline();
    await vi.advanceTimersByTimeAsync(0);
    expect(page.sent).toEqual(["one", "one"]);
    expect(saver.isBusy()).toBe(false);
  });

  it("lets somebody who comes back at once wait for the last words, but not forever", async () => {
    const { saver, write } = start({ answerMs: 1000 });
    write("one");
    saver.leave();
    const answers: boolean[] = [];
    void waitForSave("bell", 500).then((isSaved) => answers.push(isSaved));
    void waitForSave("bell", 5000).then((isSaved) => answers.push(isSaved));
    void waitForSave("tower", 5000).then((isSaved) => answers.push(isSaved));
    await vi.advanceTimersByTimeAsync(499);
    expect(answers).toEqual([true]);
    await vi.advanceTimersByTimeAsync(1);
    expect(answers).toEqual([true, false]);
    await vi.advanceTimersByTimeAsync(500);
    expect(answers).toEqual([true, false, true]);
  });

  it("says when words couldn't be saved yet", async () => {
    const { page, write } = start();
    page.result = "failed";
    write("one");
    const isSaved = waitForSave("bell", 5000);
    await vi.advanceTimersByTimeAsync(0);
    expect(await isSaved).toBe(false);
  });

  it("waits for all pages whose keys begin alike", async () => {
    for (const [key, answerMs] of [["keeper/one", 100], ["keeper/two", 300], ["other/three", 900]] as const) {
      const { saver, write } = start({ key, answerMs });
      write("words");
      saver.leave();
    }
    let hasAnswer = false;
    void waitForSave("keeper/", 5000).then(() => (hasAnswer = true));
    await vi.advanceTimersByTimeAsync(299);
    expect(hasAnswer).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(hasAnswer).toBe(true);
  });

  it("doesn't wait longer and longer with something that others shouldn't read", async () => {
    const { page, saver, write } = start();
    page.result = "failed";
    write("one");
    await vi.advanceTimersByTimeAsync(5000 + 5000 + 15_000);
    expect(page.sent).toHaveLength(3);

    saver.change(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(page.sent).toHaveLength(4);
    await vi.advanceTimersByTimeAsync(5000 + 5000);
    expect(page.sent).toHaveLength(6);
  });

  it("lets a new page for the same entry take over, after the request that's on its way", async () => {
    const first = start({ answerMs: 1000 });
    first.write("one");
    first.saver.leave();
    await vi.advanceTimersByTimeAsync(100);

    const second = start({ answerMs: 1000 });
    second.write("one two");
    void second.saver.flush();
    await vi.advanceTimersByTimeAsync(800);
    expect(second.page.sent).toEqual([]);
    await vi.advanceTimersByTimeAsync(200);
    expect(second.page.sent).toEqual(["one two"]);
    expect(first.page.sent).toEqual(["one"]);
  });

  it("tells a request that's still on its way when somebody else has taken over", async () => {
    let answer = () => {};
    const isStoppedLater: boolean[] = [];
    const saver = createAutosaver({
      key: "bell",
      save: async (isStopped) => {
        await new Promise<void>((done) => (answer = done));
        isStoppedLater.push(isStopped());
        return "saved";
      },
    });
    saver.change(true);
    await vi.advanceTimersByTimeAsync(0);
    start();
    answer();
    await vi.advanceTimersByTimeAsync(0);
    expect(isStoppedLater).toEqual([true]);
  });

  it("saves several entries, each on its own", async () => {
    const bell = start({ key: "bell" });
    const tower = start({ key: "tower" });
    bell.write("bell");
    tower.write("tower");
    const everything = saveEverything();
    await vi.advanceTimersByTimeAsync(0);
    await everything;
    expect([bell.page.sent, tower.page.sent]).toEqual([["bell"], ["tower"]]);
  });

  it("sends nothing more for an entry that was deleted", async () => {
    const { page, saver, write } = start();
    write("one");
    stopSavingOf("bell");
    saver.leave();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(page.sent).toEqual([]);
  });

  it("sends nothing more after a logout", async () => {
    const { page, write } = start();
    page.result = "failed";
    write("one");
    await vi.advanceTimersByTimeAsync(5000);
    stopSaving();
    goOnline();
    write("two");
    await vi.advanceTimersByTimeAsync(100_000);
    expect(page.sent).toHaveLength(1);
  });
});
