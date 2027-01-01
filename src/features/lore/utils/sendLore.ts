import type { LoreDetails, ProjectLoreEntry } from "../services/loreService.ts";
import { getLoreChanges, getWordsPrint, toLoreFormValues, withSavedChanges } from "./loreChanges.ts";
import type { LorePayload, LoreWork, NameRule, SentWords } from "./loreChanges.ts";

const TRIES_MAX = 4;
// On a bad connection there can be many requests without an answer
const SENT_MAX = 100;

// What the page has that sends its words, always as it is right now
export interface LorePage {
  // Without the parts that can't be saved as they are
  getWork: () => LoreWork;
  getNameRule: (work: LoreWork, choice: LorePayload) => NameRule;
  getSent: () => SentWords[];
  setSent: (sent: SentWords[]) => void;
  // The work goes on over this version: its words are the known ones, or came from here. False when
  // others can read the entry by now, and what's written here is from before that.
  onFollow: (entry: LoreDetails, sent: SentWords[]) => boolean;
  // An answer got lost, maybe to a choice alone. Then it's looked up how the entry is saved.
  isUnsure: () => boolean;
  // Then another one has taken over, or nobody is logged in any more
  isStopped: () => boolean;
}

interface LoreServer {
  // Null when that version isn't the newest one any more, or the entry is gone
  saveLore: (entry: LoreDetails, changes: LorePayload) => Promise<ProjectLoreEntry | null>;
  getLatestLore: (entry: LoreDetails) => Promise<LoreDetails | null>;
}

// Trying the same thing again and again doesn't push out what was sent before it
function withSent(sent: SentWords[], words: SentWords) {
  const text = JSON.stringify(words);
  return sent.some((item) => JSON.stringify(item) === text) ? sent : [...sent, words].slice(-SENT_MAX);
}

export type LoreAnswer =
  | { type: "saved"; work: LoreWork; row: ProjectLoreEntry }
  // `isSaved`: an earlier save had arrived, only its answer hadn't
  | { type: "nothing"; isSaved: boolean }
  | { type: "stopped" }
  // The entry was deleted
  | { type: "gone" }
  // Somebody has saved other words in the meantime, often the writer in another tab, or has only
  // made the entry public
  | { type: "newer"; entry: LoreDetails; isNewlyPublic: boolean };

// Sends what has changed, and never writes over words that weren't seen here. `choice`: something
// the writer decided on top, like making the entry public.
export async function sendLore(page: LorePage, server: LoreServer, choice: LorePayload = {}): Promise<LoreAnswer> {
  const earlier = page.getSent();
  let isUnsure = page.isUnsure();
  let isSaved = false;

  for (let count = 0; count < TRIES_MAX; count += 1) {
    const work = page.getWork();
    const changes = { ...getLoreChanges(work, page.getNameRule(work, choice)), ...choice };
    const hasChanges = Object.keys(changes).length > 0;
    if (!hasChanges && !isUnsure) return { type: "nothing", isSaved };

    const next = withSavedChanges(work, changes);
    const nextPrint = getWordsPrint(next.savedEntry);
    if (hasChanges) {
      page.setSent(withSent(page.getSent(), { print: nextPrint, values: work.values }));
      const row = await server.saveLore(work.savedEntry, changes);
      if (page.isStopped()) return { type: "stopped" };
      if (row) {
        const { updated_at, excerpt } = row;
        return { type: "saved", work: { ...next, savedEntry: { ...next.savedEntry, updated_at, excerpt } }, row };
      }
    }
    isUnsure = false;

    const latest = await server.getLatestLore(work.savedEntry);
    if (page.isStopped()) return { type: "stopped" };
    if (!latest) return { type: "gone" };

    // Renamed or moved, or the same words had arrived: from here without an answer, or from another tab
    const print = getWordsPrint(latest);
    const isKnown = print === getWordsPrint(work.savedEntry);
    const { savedEntry, savedRows } = work;
    const known = [...earlier, { print: nextPrint, values: toLoreFormValues(savedEntry, savedRows) }];
    if (!isKnown && !known.some((words) => words.print === print)) {
      return { type: "newer", entry: latest, isNewlyPublic: false };
    }
    isSaved ||= !isKnown;
    if (!page.onFollow(latest, known) && choice.is_public !== false) {
      return { type: "newer", entry: latest, isNewlyPublic: true };
    }
  }

  throw new Error("The entry changes faster than it can be saved.");
}
