import { useEffect, useRef, useState } from "react";
import type { ComponentProps, DragEvent } from "react";
import type { ProjectDragging } from "../hooks/useProjectDragging.ts";
import type { DragItem, Drop, DropTarget } from "../utils/dropTarget.ts";

// How long something waits over a row before `onWait` is called
const WAIT_MS = 550;

function getRatio(event: DragEvent) {
  const { top, height } = event.currentTarget.getBoundingClientRect();
  return (event.clientY - top) / height;
}

interface DraggableRowProps extends ComponentProps<"div"> {
  // Missing for visitors: nothing can be dragged then
  dragging?: ProjectDragging;
  // What it is when it's dragged, and what it is to something dragged over it
  item?: DragItem;
  target?: DropTarget;
  // Something that would go inside is waiting over it
  onWait?: () => void;
}

// A row that can be dragged and dropped on with the mouse, with the browser's own drag and drop.
// It remembers its own mark, so moving over a row draws only that row again.
export default function DraggableRow({
  dragging,
  item,
  target,
  onWait,
  className = "",
  ...divProps
}: DraggableRowProps) {
  const [mark, setMark] = useState<Drop["mark"] | null>(null);
  const [isDragged, setIsDragged] = useState(false);
  const fadeRef = useRef(0);

  useEffect(() => {
    if (mark !== "inside" || !onWait) {
      return;
    }

    const timer = setTimeout(onWait, WAIT_MS);
    return () => clearTimeout(timer);
  }, [mark, onWait]);

  // However a drag ends, with Escape too, no row stays lit
  useEffect(() => {
    if (!mark) {
      return;
    }

    const clearMark = () => setMark(null);
    document.addEventListener("dragend", clearMark);
    return () => document.removeEventListener("dragend", clearMark);
  }, [mark]);

  if (!dragging) {
    return <div className={className} {...divProps} />;
  }

  function handleDragStart(event: DragEvent) {
    if (!item) {
      return;
    }

    dragging?.start(item);
    event.dataTransfer.effectAllowed = "move";
    // The whole row under the pointer, or a link would show its address there
    const { left, top } = event.currentTarget.getBoundingClientRect();
    event.dataTransfer.setDragImage(event.currentTarget, event.clientX - left, event.clientY - top);
    // Nor should a text field take that address. Firefox drags nothing without data.
    event.dataTransfer.clearData();
    event.dataTransfer.setData("application/x-lorelight", item.id);
    // A moment later, or the picture under the pointer would be faded too
    fadeRef.current = requestAnimationFrame(() => setIsDragged(true));
  }

  function handleDragEnd() {
    dragging?.end();
    cancelAnimationFrame(fadeRef.current);
    setIsDragged(false);
  }

  // preventDefault() is how a row says that something may be dropped here
  function handleDragOver(event: DragEvent) {
    const drop = target && dragging?.getDrop(target, getRatio(event));
    if (drop) {
      event.preventDefault();
    }
    setMark(drop?.mark ?? null);
  }

  function handleDragLeave(event: DragEvent) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setMark(null);
    }
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    setMark(null);
    if (target) {
      dragging?.drop(target, getRatio(event));
    }
  }

  return (
    <div
      {...divProps}
      className={isDragged ? `${className} is-dragged` : className}
      data-drop={mark ?? undefined}
      draggable={item ? true : undefined}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragEnter={handleDragOver}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    />
  );
}
