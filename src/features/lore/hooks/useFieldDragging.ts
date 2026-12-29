import { useRef, useState } from "react";
import type { DragEvent, RefObject } from "react";
import { placeField } from "../utils/arrangeFields.ts";
import type { Destination } from "../utils/arrangeFields.ts";
import { getFieldDrop } from "../utils/fieldDrop.ts";
import type { FieldDrop } from "../utils/fieldDrop.ts";
import { hasStackedFields, measureBox, measureRows } from "../utils/measureRows.ts";
import type { StoredRow } from "../utils/storedFields.ts";

interface FieldDragging {
  // The element the fields stand in. The mark is placed in it too.
  frameRef: RefObject<HTMLDivElement | null>;
  rows: StoredRow[];
  isRtl: boolean;
  // While it's saving
  isLocked: boolean;
  onDrop: (id: string, anchorId: string, place: Destination) => void;
}

// Moving fields with the mouse, by their dots or their picture, with the browser's own drag and
// drop. The handlers belong on the frame.
export function useFieldDragging({ frameRef, rows, isRtl, isLocked, onDrop }: FieldDragging) {
  const draggedRef = useRef<{ id: string; isPicture: boolean } | null>(null);
  const fadeRef = useRef(0);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [drop, setDrop] = useState<FieldDrop | null>(null);

  function end() {
    cancelAnimationFrame(fadeRef.current);
    draggedRef.current = null;
    setDraggedId(null);
    setDrop(null);
  }

  function onDragStart(event: DragEvent) {
    const field = (event.target as Element).closest<HTMLElement>(".field-editor");
    const isHandle = event.target instanceof Element && event.target.matches(".field-grip, .field-picture img");
    // Words that are dragged stay the business of their text
    if (!field?.dataset.id || !isHandle) {
      return;
    }
    if (isLocked) {
      event.preventDefault();
      return;
    }

    const { id } = field.dataset;
    draggedRef.current = { id, isPicture: field.dataset.type === "image" };
    event.dataTransfer.effectAllowed = "move";
    const { left, top } = field.getBoundingClientRect();
    event.dataTransfer.setDragImage(field, event.clientX - left, event.clientY - top);
    // No address or picture that a text could take. Firefox drags nothing without data.
    event.dataTransfer.clearData();
    event.dataTransfer.setData("application/x-lorelight-field", id);
    // A moment later, or the picture under the pointer would be faded too
    fadeRef.current = requestAnimationFrame(() => setDraggedId(id));
  }

  function findDrop(event: DragEvent) {
    const frame = frameRef.current;
    const dragged = draggedRef.current;
    if (!frame || !dragged) {
      return null;
    }

    const point = { x: event.clientX, y: event.clientY };
    const found = getFieldDrop(measureRows(frame), point, dragged, { isRtl, isStacked: hasStackedFields(frame) });
    // Nothing is shown where nothing would change
    return found && placeField(rows, dragged.id, found.anchorId, found.place) !== rows ? found : null;
  }

  // While the event is still on its way down, so a text under the pointer doesn't take it for words
  function onDragOverCapture(event: DragEvent) {
    if (!draggedRef.current) {
      return;
    }

    event.stopPropagation();
    const found = findDrop(event);
    // preventDefault() says that something may be dropped here
    if (found) {
      event.preventDefault();
    }

    const frame = frameRef.current && measureBox(frameRef.current);
    const next = found && frame && {
      ...found,
      mark: { ...found.mark, left: found.mark.left - frame.left, top: found.mark.top - frame.top },
    };
    setDrop((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
  }

  function onDropCapture(event: DragEvent) {
    const dragged = draggedRef.current;
    if (!dragged) {
      return;
    }

    event.stopPropagation();
    event.preventDefault();
    const found = findDrop(event);
    end();
    if (found) {
      onDrop(dragged.id, found.anchorId, found.place);
    }
  }

  function onDragLeave(event: DragEvent) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setDrop(null);
    }
  }

  const handlers = {
    onDragStart,
    onDragEnterCapture: onDragOverCapture,
    onDragOverCapture,
    onDropCapture,
    onDragLeave,
    onDragEnd: end,
  };

  return { draggedId, drop, handlers };
}
