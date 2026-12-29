import { useRef, useState } from "react";
import type { PointerEvent } from "react";

const CORNERS = ["nw", "ne", "se", "sw"];
// Near one of these the picture snaps to it. Alt turns that off.
const STOPS = [25, 33, 50, 67, 75, 100];

export interface PictureSize {
  width: number;
  // Where it goes when it was as wide as the page until now
  side: "left" | "right";
  gesture: string;
}

interface PictureCornersProps {
  // Its width as a share of the page or its row
  width: number;
  // Then it grows on both sides
  isCentered: boolean;
  onResize: (size: PictureSize) => void;
}

// The corners of a picture change its size with the mouse. For keyboards and fingers there's a
// slider in the menu.
export default function PictureCorners({ width, isCentered, onResize }: PictureCornersProps) {
  const startRef = useRef({ x: 0, y: 0, width: 0, pixelsPerPercent: 1, ratio: 1, gesture: "" });
  const [isResizing, setIsResizing] = useState(false);

  function handlePointerDown(event: PointerEvent<HTMLSpanElement>) {
    const frame = event.currentTarget.parentElement?.getBoundingClientRect();
    // A finger wants to scroll
    if (!frame || event.button !== 0 || event.pointerType === "touch") {
      return;
    }

    // No words are selected on the way
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    startRef.current = {
      x: event.clientX,
      y: event.clientY,
      width,
      pixelsPerPercent: frame.width / width,
      ratio: frame.width / Math.max(1, frame.height),
      gesture: crypto.randomUUID(),
    };
    setIsResizing(true);
  }

  function handlePointerMove(event: PointerEvent, corner: string) {
    if (!isResizing) {
      return;
    }

    const start = startRef.current;
    const isLeft = corner.includes("w");
    const across = (event.clientX - start.x) * (isLeft ? -1 : 1) * (isCentered ? 2 : 1);
    const down = (event.clientY - start.y) * (corner.includes("n") ? -1 : 1);
    if (Math.hypot(across, down) < 3) {
      return;
    }

    const growth = Math.abs(across) >= Math.abs(down) ? across : down * start.ratio;
    const wanted = Math.round(start.width + growth / start.pixelsPerPercent);
    const stop = event.altKey ? undefined : STOPS.find((value) => Math.abs(value - wanted) <= 2);
    onResize({ width: stop ?? wanted, side: isLeft ? "right" : "left", gesture: start.gesture });
  }

  return (
    <>
      {CORNERS.map((corner) => (
        <span
          key={corner}
          className="field-corner"
          data-corner={corner}
          title="Drag to resize"
          onPointerDown={handlePointerDown}
          onPointerMove={(event) => handlePointerMove(event, corner)}
          onLostPointerCapture={() => setIsResizing(false)}
        />
      ))}
      {isResizing && <span className="field-percent">{Math.round(width)}%</span>}
    </>
  );
}
