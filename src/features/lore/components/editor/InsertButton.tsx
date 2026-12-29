import { useEffect, useState } from "react";
import type { RefObject } from "react";
import Icon from "../../../../shared/components/Icon.tsx";
import type { InsertPoint } from "../../utils/arrangeFields.ts";
import { getGap } from "../../utils/fieldDrop.ts";
import type { Gap } from "../../utils/fieldDrop.ts";
import { measureBox, measureRows } from "../../utils/measureRows.ts";
import type { StoredRow } from "../../utils/storedFields.ts";

// How far outside of the fields the + can still show
const MARGIN = 20;

interface InsertButtonProps {
  // The element the fields stand in, which this button is placed in too
  frameRef: RefObject<HTMLDivElement | null>;
  rows: StoredRow[];
  menuId: string;
  anchorName: string;
  onPress: (point: InsertPoint) => void;
}

// The small + that shows when a mouse is between two rows. Keyboards and fingers have "Insert
// below…" in the menu of each field.
export default function InsertButton({ frameRef, rows, menuId, anchorName, onPress }: InsertButtonProps) {
  // Measured from the corner of the frame, so it scrolls along
  const [gap, setGap] = useState<Gap | null>(null);

  // Setting state while rendering is React's own way to reset it when a value changes
  const [knownRows, setKnownRows] = useState(rows);
  if (rows !== knownRows) {
    setKnownRows(rows);
    setGap(null);
  }

  useEffect(() => {
    function handlePointerMove(event: PointerEvent) {
      const frame = frameRef.current;
      const target = event.target as Element;
      // It stays while its menu is open, and while it has the focus
      const isUsed = document.querySelector(".field-insert:focus, .field-menu:popover-open");
      if (!frame || isUsed || target.closest(".field-insert")) {
        return;
      }

      const box = measureBox(frame);
      const point = { x: event.clientX, y: event.clientY };
      const isNear = point.y > box.top - MARGIN && point.y < box.top + box.height + MARGIN;
      const canShow = isNear && event.pointerType !== "touch" && event.buttons === 0;
      const found = canShow ? getGap(measureRows(frame), box, point) : null;
      setGap(found && { ...found, x: found.x - box.left, y: found.y - box.top });
    }

    document.addEventListener("pointermove", handlePointerMove);
    return () => document.removeEventListener("pointermove", handlePointerMove);
  }, [frameRef]);

  if (!gap) {
    return null;
  }

  return (
    <button
      type="button"
      className="field-insert"
      style={{ anchorName, left: gap.x, top: gap.y }}
      popoverTarget={menuId}
      aria-label="Add a field here"
      title="Add a field here"
      onClick={() => onPress(gap.belowId === null ? { at: "start" } : { at: "below", id: gap.belowId })}
    >
      <Icon name="plus" size={13} />
    </button>
  );
}
