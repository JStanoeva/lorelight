import { useEffect, useRef } from "react";

const PAUSE_MS = 5000;

// Calls `onReturn` when the writer comes back to this window, because something may have changed in
// another tab or on another device meanwhile. Null: nothing to do.
export function usePageReturn(onReturn: (() => unknown) | null) {
  const returnedAtRef = useRef(0);

  useEffect(() => {
    if (!onReturn) {
      return;
    }

    function handleReturn() {
      if (!document.hidden && Date.now() - returnedAtRef.current > PAUSE_MS) {
        returnedAtRef.current = Date.now();
        onReturn?.();
      }
    }

    window.addEventListener("focus", handleReturn);
    document.addEventListener("visibilitychange", handleReturn);
    return () => {
      window.removeEventListener("focus", handleReturn);
      document.removeEventListener("visibilitychange", handleReturn);
    };
  }, [onReturn]);
}
