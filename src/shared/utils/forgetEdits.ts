import { stopSavingOf } from "./autosaver.ts";
import { forgetDraft } from "./editDraft.ts";
import { endSession, removeCancelled } from "./editSession.ts";

// The entry or project was deleted, so its words have nowhere to go
export function forgetEdits(key: string) {
  stopSavingOf(key);
  forgetDraft(key);
  endSession(key);
  removeCancelled(key);
}
