// "nothing": there was no change to save. "kept": something can't be saved as it is, like a title
// that's too long, and trying again wouldn't help. "failed": no connection, for example.
export type SaveResult = "saved" | "nothing" | "kept" | "failed";
// "waiting": there are words that aren't saved yet. "": nothing has been saved, and nothing has to be.
export type SaveStatus = "" | "waiting" | "saved" | "kept" | "failed";

const QUIET_MS = 5000;
const LONGEST_MS = 30_000;
const RETRIES_MS = [5000, 15_000, 30_000, 60_000];

interface AutosaverOptions {
  // What's saved, for example one entry. Two savers of the same thing never send at the same time.
  key: string;
  // Sends whatever has changed until now. Once it's stopped, the answer belongs to nobody.
  save: (isStopped: () => boolean) => Promise<SaveResult>;
  onStatus?: (status: SaveStatus) => void;
}

export type Autosaver = ReturnType<typeof createAutosaver>;

const savers = new Map<string, Autosaver>();
// The last request for each key
const requests = new Map<string, Promise<unknown>>();

// Saves five seconds after the last change, and at least every thirty seconds in long writing. After
// its page was left it goes on until everything is saved.
export function createAutosaver({ key, save, onStatus }: AutosaverOptions) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> | null = null;
  // When the first change came that isn't saved yet
  let changedAt: number | null = null;
  let isHurried = false;
  let failures = 0;
  let status: SaveStatus = "";
  let hasSaved = false;
  let isLeft = false;
  let isStopped = false;

  function setStatus(next: SaveStatus) {
    if (next !== status) {
      status = next;
      onStatus?.(next);
    }
  }

  function schedule(delay: number) {
    clearTimeout(timer);
    timer = setTimeout(() => void run(), delay);
  }

  function scheduleChange() {
    const longest = (changedAt ?? Date.now()) + LONGEST_MS - Date.now();
    schedule(isLeft || isHurried ? 0 : Math.max(0, Math.min(QUIET_MS, longest)));
  }

  // `earlier`: another saver of the same thing can still be on its way
  async function send(earlier?: Promise<unknown>) {
    await earlier;
    if (isStopped) return;

    // What's changed from here on belongs to the next request
    const firstChange = changedAt;
    const wasHurried = isHurried;
    changedAt = null;
    isHurried = false;
    setStatus("waiting");
    const result = await save(() => isStopped).catch((): SaveResult => "failed");

    if (result === "failed") {
      changedAt = firstChange ?? changedAt ?? Date.now();
      isHurried ||= wasHurried;
      setStatus("failed");
      if (!isStopped) schedule(RETRIES_MS[isHurried ? 0 : Math.min(failures, RETRIES_MS.length - 1)]);
      failures += 1;
      return;
    }

    failures = 0;
    hasSaved ||= result === "saved";
    if (changedAt !== null) {
      if (!isStopped) scheduleChange();
    } else {
      setStatus(result === "nothing" ? (hasSaved ? "saved" : "") : result);
    }
  }

  function run() {
    clearTimeout(timer);
    if (!running) {
      const request = send(requests.get(key)).finally(() => {
        running = null;
        if (requests.get(key) === request) requests.delete(key);
      });
      running = request;
      requests.set(key, request);
    }
    return running;
  }

  function handleOnline() {
    if (failures > 0) void run();
  }

  // Something was written. `isUrgent`: others shouldn't read the old version any longer.
  function change(isUrgent = false) {
    if (isStopped) return;

    changedAt ??= Date.now();
    isHurried ||= isUrgent;
    // After a failure the next try has its time already
    if (!running && (failures === 0 || isUrgent)) scheduleChange();
    if (failures === 0) setStatus("waiting");
  }

  // Saves right now, and says how it stands then
  async function flush(): Promise<SaveStatus> {
    if (running) await running;
    while (changedAt !== null && !isStopped) {
      await run();
      if (failures > 0) break;
    }
    return status;
  }

  function stop() {
    isStopped = true;
    clearTimeout(timer);
    window.removeEventListener("online", handleOnline);
    if (savers.get(key) === saver) savers.delete(key);
  }

  // The page was left: what's still open is saved at once. Its writer can have chosen something
  // right before, so it goes on listening until the page is opened again.
  function leave() {
    isLeft = true;
    if (changedAt !== null) void run();
  }

  const saver = {
    change,
    flush,
    leave,
    stop,
    getStatus: () => status,
    isBusy: () => changedAt !== null || running !== null,
    // The same page was opened again, and saves itself from there
    isReplaced: () => savers.has(key) && savers.get(key) !== saver,
  };
  savers.get(key)?.stop();
  savers.set(key, saver);
  window.addEventListener("online", handleOnline);
  return saver;
}

// Whoever reads something right after leaving its page would get it without its last words. Whether
// they've all arrived. `key`: of one page, or how the keys of several begin. `ms`: the longest to wait.
export async function waitForSave(key: string, ms: number) {
  const busySavers = [...savers].filter(([name, saver]) => name.startsWith(key) && saver.isBusy());
  if (busySavers.length === 0) return true;

  return Promise.race([
    Promise.all(busySavers.map(([, saver]) => saver.flush())).then(() => busySavers.every(([, saver]) => !saver.isBusy())),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), ms)),
  ]);
}

export function stopSavingOf(key: string) {
  savers.get(key)?.stop();
}

// Before a logout
export async function saveEverything() {
  await Promise.all([...savers.values()].map((saver) => saver.flush()));
}

// After it: nobody is logged in who could save anything
export function stopSaving() {
  [...savers.values()].forEach((saver) => saver.stop());
}
