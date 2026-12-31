import { useEffect, useRef } from "react";
import type { SyntheticEvent } from "react";

const REST_MS = 80;

// Loads an entry while the mouse or the keyboard focus rests on a link to it, so it's often there
// by the time of the click. For the element around the links.
export function useLinkPreload(preload: (entryId: string) => void) {
  const timerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  function handleRest({ target }: SyntheticEvent) {
    window.clearTimeout(timerRef.current);
    const link = target instanceof Element ? target.closest('a[href^="/lore/"]') : null;
    const entryId = link?.getAttribute("href")?.split("/")[2];
    if (entryId) {
      timerRef.current = window.setTimeout(() => preload(entryId), REST_MS);
    }
  }

  return { onPointerOver: handleRest, onFocus: handleRest };
}
