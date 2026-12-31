// What somebody has written and not saved yet, kept in this browser. Each account has its own
// drafts, so nobody else who logs in here sees them.
const PREFIX = "lorelight-draft";
// Goes up when a page can no longer read what an older one has kept
const VERSION = 1;

// The address of what's being written: /lore/<id> or /projects/<id>
export type DraftKind = "lore" | "projects";

interface NewDraft {
  title: string;
  content: unknown;
}

// Each one has a new id, because the same page can be open in two tabs
interface StoredDraft extends NewDraft {
  id: string;
  version: number;
}

export interface UnsavedPage {
  title: string;
  path: string;
}

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

// The browser tells only the other tabs about a change
export function subscribeToDrafts(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function getDraftKey(userId: string, kind: DraftKind, id: string) {
  return `${PREFIX}/${userId}/${kind}/${id}`;
}

function parseDraft(json: string | null): StoredDraft | null {
  try {
    const draft = JSON.parse(json ?? "null");
    return draft?.version === VERSION && typeof draft.id === "string" && draft.content ? draft : null;
  } catch {
    return null;
  }
}

// Reading fails when the browser blocks storage
export function readDraft(key: string) {
  try {
    return parseDraft(localStorage.getItem(key));
  } catch {
    return null;
  }
}

export function hasDraft(key: string) {
  return readDraft(key) !== null;
}

// Gives its id, or null when there's no room for it or storage is blocked
export function writeDraft(key: string, { title, content }: NewDraft) {
  const draft: StoredDraft = { id: crypto.randomUUID(), version: VERSION, title, content };
  try {
    localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    return null;
  }

  notify();
  return draft.id;
}

// `id`: then only this one goes, not one that another tab has written since
export function removeDraft(key: string, id?: string | null) {
  const draft = readDraft(key);
  if (draft && (id === undefined || draft.id === id)) {
    localStorage.removeItem(key);
    notify();
  }
}

function getDraftKeys(userId: string) {
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(`${PREFIX}/${userId}/`));
  } catch {
    return [];
  }
}

export function getUnsavedPages(userId: string): UnsavedPage[] {
  return getDraftKeys(userId).flatMap((key) => {
    const draft = readDraft(key);
    const [kind, id] = key.split("/").slice(-2);
    return draft ? { title: String(draft.title), path: `/${kind}/${id}/edit` } : [];
  });
}

export function removeAllDrafts(userId: string) {
  getDraftKeys(userId).forEach((key) => localStorage.removeItem(key));
  notify();
}
