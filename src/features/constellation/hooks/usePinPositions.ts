import { useEffect, useState } from "react";
import type { RefObject } from "react";
import type { PinPositions } from "../utils/threads.ts";

interface MeasuredPins {
  key: string | null;
  pins: PinPositions | null;
}

// Pin centres { [entryId]: { x, y } } in px from the surface's top-left, null until measured.
// `layoutKey` re-measures when the cards change, even if the list keeps its size.
export function usePinPositions(
  surfaceRef: RefObject<HTMLElement | null>,
  listRef: RefObject<HTMLElement | null>,
  layoutKey: string,
) {
  const [measured, setMeasured] = useState<MeasuredPins>({ key: null, pins: null });

  useEffect(() => {
    const surface = surfaceRef.current;
    const list = listRef.current;
    if (!surface || !list) {
      return undefined;
    }

    // Arrow functions, unlike hoisted ones, keep the null checks above
    const measure = () => {
      const surfaceBox = surface.getBoundingClientRect();
      const pins: PinPositions = {};
      list.querySelectorAll<HTMLElement>("[data-pin-cell]").forEach((cell) => {
        const entryId = cell.dataset.pinCell;
        const pinBox = cell.querySelector("[data-pin]")?.getBoundingClientRect();
        if (!entryId || !pinBox) {
          return;
        }

        pins[entryId] = {
          x: pinBox.left + pinBox.width / 2 - surfaceBox.left,
          y: pinBox.top + pinBox.height / 2 - surfaceBox.top,
        };
      });

      setMeasured({ key: layoutKey, pins });
    };

    // The observer calls measure() right after it starts watching, then on every size change
    const observer = new ResizeObserver(measure);
    observer.observe(list);

    return () => observer.disconnect();
  }, [surfaceRef, listRef, layoutKey]);

  // Positions of an earlier list would put threads where no pin is (for a frame after a removal)
  return measured.key === layoutKey ? measured.pins : null;
}
