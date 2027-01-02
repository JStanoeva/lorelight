import { useEffect, useState } from "react";
import type { RefObject } from "react";
import type { BoardPlaces } from "../utils/threads.ts";

interface Measured {
  key: string | null;
  places: BoardPlaces | null;
}

function measure(board: HTMLElement): BoardPlaces {
  const box = board.getBoundingClientRect();
  const places: BoardPlaces = { width: box.width, pinWidth: 0, pins: {} };

  board.querySelectorAll<HTMLElement>("[data-pin]").forEach((pin) => {
    const star = pin.querySelector("[data-star]")?.getBoundingClientRect();
    if (!pin.dataset.pin || !star) return;

    places.pinWidth = pin.getBoundingClientRect().width;
    places.pins[pin.dataset.pin] = {
      x: star.left + star.width / 2 - box.left,
      y: star.top + star.height / 2 - box.top,
    };
  });

  return places;
}

// Where the stars are on the board, null until measured. `pinKey` changes with the pins, which are
// then measured again although the board can keep its size.
export function useBoardPlaces(boardRef: RefObject<HTMLElement | null>, pinKey: string) {
  const [measured, setMeasured] = useState<Measured>({ key: null, places: null });

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;

    // Calls back at once, then whenever the board changes its size
    const observer = new ResizeObserver(() => setMeasured({ key: pinKey, places: measure(board) }));
    observer.observe(board);
    return () => observer.disconnect();
  }, [boardRef, pinKey]);

  // The places of other pins would lead threads to where no star is
  return measured.key === pinKey ? measured.places : null;
}
