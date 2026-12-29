import { useRef } from "react";
import type { ProjectLoreEntry } from "../../lore/services/loreService.ts";
import type { LoreFolder } from "../services/folderService.ts";
import { getEntryDrop, getFolderDrop } from "../utils/dropTarget.ts";
import type { DragItem, Drop, DropTarget } from "../utils/dropTarget.ts";

interface ProjectDraggingOptions {
  folders: LoreFolder[];
  entries: ProjectLoreEntry[];
  onStart: () => void;
  onDrop: (item: DragItem, drop: Drop) => void;
}

// Knows what is being dragged, and what a drop on a row would do
export function useProjectDragging({ folders, entries, onStart, onDrop }: ProjectDraggingOptions) {
  // The browser tells a row what is over it only once it's dropped. A ref, because nothing is
  // drawn from it.
  const itemRef = useRef<DragItem | null>(null);

  function getDrop(target: DropTarget, ratio: number) {
    const item = itemRef.current;
    if (!item) {
      return null;
    }
    return item.type === "folder"
      ? getFolderDrop(folders, item.id, target, ratio)
      : getEntryDrop(entries, item.id, target, ratio);
  }

  return {
    start: (item: DragItem) => {
      itemRef.current = item;
      // A moment later: a page that shifts while a drag begins can end it
      requestAnimationFrame(onStart);
    },
    end: () => {
      itemRef.current = null;
    },
    getDrop,
    drop: (target: DropTarget, ratio: number) => {
      const drop = getDrop(target, ratio);
      if (itemRef.current && drop) {
        onDrop(itemRef.current, drop);
      }
    },
  };
}

export type ProjectDragging = ReturnType<typeof useProjectDragging>;
