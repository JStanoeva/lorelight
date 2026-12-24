import { useEffect } from "react";
import type { RefObject } from "react";

// Uses pointerdown, not focus events: Safari doesn't move focus to a clicked button.
export function useOutsideClick(
  ref: RefObject<HTMLElement | null>,
  isActive: boolean,
  onOutsideClick: () => void,
) {
  useEffect(() => {
    if (!isActive) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        onOutsideClick();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [ref, isActive, onOutsideClick]);
}
