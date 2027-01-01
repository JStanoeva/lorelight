import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { allowDraft, readDraft, removeDraft, writeDraft } from "../utils/editDraft.ts";
import type { NewDraft } from "../utils/editDraft.ts";

const DELAY_MS = 500;

interface EditDraft {
  key: string;
  // What the draft is made of. A new object after each change, otherwise the same.
  content: object;
  // Everything needed to go on writing later. Null when all of it is saved.
  getDraft: () => NewDraft | null;
  // What the browser has kept for this page is no longer needed
  isOutdated: boolean;
}

// Keeps what isn't saved yet in this browser: half a second after the last change, and at once when
// the page is left. So a refresh, a closed tab or a wrong click loses nothing.
export function useEditDraft({ key, content, getDraft, isOutdated }: EditDraft) {
  // The draft this page goes on with, and later the last one it wrote. Another tab can have newer ones.
  const [openedId] = useState(() => readDraft(key)?.id ?? null);
  const draftIdRef = useRef(openedId);
  // Words that came back are kept again at once, as they are now
  const [savedContent] = useState(isOutdated ? content : null);
  const [isKept, setIsKept] = useState(true);
  const isWaitingRef = useRef(false);
  const isClosedRef = useRef(false);
  const getDraftRef = useRef(getDraft);

  useLayoutEffect(() => {
    getDraftRef.current = getDraft;
  });

  // Also called once the page has been left, when a save that was still on its way has arrived
  const keepDraft = useCallback(() => {
    if (isClosedRef.current) {
      return;
    }

    isWaitingRef.current = false;
    const draft = getDraftRef.current();
    if (draft) {
      const { id, isKept: hasRoom } = writeDraft(key, draft, draftIdRef.current);
      draftIdRef.current = id;
      setIsKept(hasRoom);
    } else {
      removeDraft(key, draftIdRef.current);
      setIsKept(true);
    }
  }, [key]);

  useEffect(() => {
    if (content === savedContent) {
      return;
    }

    isWaitingRef.current = true;
    const timer = setTimeout(keepDraft, DELAY_MS);
    return () => clearTimeout(timer);
  }, [content, savedContent, keepDraft]);

  useEffect(() => {
    if (isOutdated) {
      removeDraft(key, openedId);
    }
  }, [isOutdated, key, openedId]);

  useEffect(() => {
    allowDraft(key);
    // Another tab can have put its own words in the place of these
    const keepNow = () => {
      if (isWaitingRef.current || (readDraft(key)?.id ?? null) !== draftIdRef.current) keepDraft();
    };
    // On a phone, a page that's put away is often closed without another word
    window.addEventListener("pagehide", keepNow);
    document.addEventListener("visibilitychange", keepNow);

    return () => {
      window.removeEventListener("pagehide", keepNow);
      document.removeEventListener("visibilitychange", keepNow);
      keepNow();
    };
  }, [key, keepDraft]);

  // Everything is saved, or given up. Nothing is kept from now on.
  const closeDraft = useCallback(() => {
    isClosedRef.current = true;
    removeDraft(key, draftIdRef.current);
  }, [key]);

  return { isKept, keepDraft, closeDraft };
}
