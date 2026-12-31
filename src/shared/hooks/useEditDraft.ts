import { useEffect, useEffectEvent, useRef, useState } from "react";
import { readDraft, removeDraft, writeDraft } from "../utils/editDraft.ts";

const DELAY_MS = 500;

interface EditDraft {
  key: string;
  title: string;
  // Everything needed to go on writing later. A new object after each change, otherwise the same.
  content: object;
  // Whether there's anything in it to save
  hasChanges: () => boolean;
  // What the browser has kept for this page is no longer needed
  isOutdated: boolean;
}

// Keeps what isn't saved yet in this browser: half a second after the last change, and at once when
// the page is left. So a refresh, a closed tab or a wrong click loses nothing.
export function useEditDraft({ key, title, content, hasChanges, isOutdated }: EditDraft) {
  // The draft this page goes on with, and later the last one it wrote. Another tab can have newer ones.
  const [openedId] = useState(() => readDraft(key)?.id ?? null);
  const draftIdRef = useRef(openedId);
  // Words that came back are kept again at once, as they are now
  const [savedContent] = useState(isOutdated ? content : null);
  const [isKept, setIsKept] = useState(true);
  const isWaitingRef = useRef(false);
  const isClosedRef = useRef(false);

  const keep = useEffectEvent(() => {
    if (!isWaitingRef.current || isClosedRef.current) {
      return;
    }

    isWaitingRef.current = false;
    if (hasChanges()) {
      const id = writeDraft(key, { title, content });
      draftIdRef.current = id ?? draftIdRef.current;
      setIsKept(id !== null);
    } else {
      removeDraft(key, draftIdRef.current);
      setIsKept(true);
    }
  });

  useEffect(() => {
    if (content === savedContent) {
      return;
    }

    isWaitingRef.current = true;
    const timer = setTimeout(() => keep(), DELAY_MS);
    return () => clearTimeout(timer);
  }, [content, savedContent]);

  useEffect(() => {
    if (isOutdated) {
      removeDraft(key, openedId);
    }
  }, [isOutdated, key, openedId]);

  useEffect(() => {
    const keepNow = () => keep();
    // On a phone, a page that's put away is often closed without another word
    window.addEventListener("pagehide", keepNow);
    document.addEventListener("visibilitychange", keepNow);

    return () => {
      window.removeEventListener("pagehide", keepNow);
      document.removeEventListener("visibilitychange", keepNow);
      keepNow();
    };
  }, []);

  // Saved, or given up. Nothing is kept from now on, although the page follows what was saved.
  function closeDraft() {
    isClosedRef.current = true;
    removeDraft(key, draftIdRef.current);
  }

  return { isKept, closeDraft };
}
