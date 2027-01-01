import type { NewDraft } from "./editDraft.ts";

const PREFIX = "lorelight-edit";

// A page that's being edited, from Edit until Done or Cancel, and what Cancel took away. Only in
// this tab: it survives a refresh, and a trip to another page.
type SessionKind = "session" | "cancelled";

// The browser's own storage can be full, or blocked. Then a refresh is all that's not survived.
const remembered = new Map<string, unknown>();

function getStorageKey(kind: SessionKind, key: string) {
  return `${PREFIX}/${kind}/${key}`;
}

function read(storageKey: string): unknown {
  if (remembered.has(storageKey)) return remembered.get(storageKey);
  try {
    return JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
  } catch {
    return null;
  }
}

function write(storageKey: string, content: unknown) {
  remembered.set(storageKey, content);
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(content));
  } catch {
    remove(storageKey);
    remembered.set(storageKey, content);
  }
}

function remove(storageKey: string) {
  remembered.delete(storageKey);
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    // Blocked, so nothing is in it
  }
}

// `key`: the same as for the page's draft
export function readSession(key: string) {
  return read(getStorageKey("session", key));
}

// What isn't named stays as it is
export function writeSession(key: string, content: object) {
  const storageKey = getStorageKey("session", key);
  write(storageKey, { ...Object(read(storageKey)), ...content });
}

export function endSession(key: string) {
  remove(getStorageKey("session", key));
}

export function readCancelled(key: string) {
  return read(getStorageKey("cancelled", key)) as NewDraft | null;
}

export function keepCancelled(key: string, draft: NewDraft) {
  write(getStorageKey("cancelled", key), draft);
}

export function removeCancelled(key: string) {
  remove(getStorageKey("cancelled", key));
}

// After a logout, or once somebody else has logged in: `userId` is the one whose pages stay
export function removeSessions(userId?: string) {
  const isOver = (key: string) => key.startsWith(`${PREFIX}/`) && !(userId && key.includes(`/${userId}/`));
  [...remembered.keys()].filter(isOver).forEach(remove);
  try {
    Object.keys(sessionStorage).filter(isOver).forEach(remove);
  } catch {
    // Blocked, so nothing is in it
  }
}
