// What somebody has written and not saved yet, kept in this browser. Each account has its own
// drafts, so nobody else who logs in here sees them.
const PREFIX = "lorelight-draft";
// Goes up when a page can no longer read what an older one has kept
const VERSION = 1;

// The address of what's being written: /lore/<id>, /projects/<id> or the writer's own /profile
export type DraftKind = "lore" | "projects" | "profile";

export interface NewDraft {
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
// Without room in the browser's storage, or when it's blocked: for as long as this tab stays open
const remembered = new Map<string, StoredDraft>();
// Logged out, maybe in another tab. A page that's still open can want to keep something after that.
const loggedOutIds = new Set<string>();
// The same for something that was just deleted
const forgottenKeys = new Set<string>();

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
function readStoredDraft(key: string) {
  try {
    return parseDraft(localStorage.getItem(key));
  } catch {
    return null;
  }
}

export function readDraft(key: string) {
  return remembered.get(key) ?? readStoredDraft(key);
}

export function hasDraft(key: string) {
  return readDraft(key) !== null;
}

// `isKept`: whether it would survive a refresh. `lastId`: of the draft this page wrote before.
export function writeDraft(key: string, { title, content }: NewDraft, lastId: string | null = null) {
  if (loggedOutIds.has(key.split("/")[1]) || forgottenKeys.has(key)) {
    return { id: lastId, isKept: true };
  }

  const draft: StoredDraft = { id: crypto.randomUUID(), version: VERSION, title, content };
  let isKept = true;
  try {
    localStorage.setItem(key, JSON.stringify(draft));
    remembered.delete(key);
  } catch {
    // With the id of the last one that had room, so both go together
    draft.id = lastId ?? draft.id;
    remembered.set(key, draft);
    isKept = false;
  }

  notify();
  return { id: draft.id, isKept };
}

// `id`: then only this one goes, not one that another tab has written since
export function removeDraft(key: string, id?: string | null) {
  const isMeant = (draft: StoredDraft | null | undefined) => Boolean(draft && (id === undefined || draft.id === id));
  const isRemembered = isMeant(remembered.get(key));
  const isStored = isMeant(readStoredDraft(key));
  if (isRemembered) remembered.delete(key);
  if (isStored) localStorage.removeItem(key);
  if (isRemembered || isStored) notify();
}

// Deleted, so its page has nothing to keep any more, until it's opened again
export function forgetDraft(key: string) {
  forgottenKeys.add(key);
  removeDraft(key);
}

export function allowDraft(key: string) {
  forgottenKeys.delete(key);
}

function getDraftKeys(userId: string) {
  const isOwn = (key: string) => key.startsWith(`${PREFIX}/${userId}/`);
  const rememberedKeys = [...remembered.keys()].filter(isOwn);
  try {
    return [...new Set([...Object.keys(localStorage).filter(isOwn), ...rememberedKeys])];
  } catch {
    return rememberedKeys;
  }
}

export function getUnsavedPages(userId: string): UnsavedPage[] {
  return getDraftKeys(userId).flatMap((key) => {
    const draft = readDraft(key);
    const [kind, id] = key.split("/").slice(-2);
    const path = kind === "profile" ? "/profile/edit" : `/${kind}/${id}/edit`;
    return draft ? { title: String(draft.title), path } : [];
  });
}

// After a logout: nothing of this account is kept any more, until it logs in again
export function removeAllDrafts(userId: string) {
  loggedOutIds.add(userId);
  getDraftKeys(userId).forEach((key) => removeDraft(key));
}

export function allowDrafts(userId: string) {
  loggedOutIds.delete(userId);
}
