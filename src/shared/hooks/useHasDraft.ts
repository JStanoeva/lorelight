import { useSyncExternalStore } from "react";
import { hasDraft, subscribeToDrafts } from "../utils/editDraft.ts";

// Whether unsaved words of this page wait in the browser, also those another tab is writing.
// `key`: null in the editor itself, and for everybody but the page's owner.
export function useHasDraft(key: string | null) {
  return useSyncExternalStore(subscribeToDrafts, () => key !== null && hasDraft(key));
}
