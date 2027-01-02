import { useMemo, useRef, useState } from "react";
import Icon from "../../../shared/components/Icon.tsx";
import { getCategory } from "../../lore/utils/getCategory.ts";
import { useBoardPlaces } from "../hooks/useBoardPlaces.ts";
import type { SavedEntry } from "../services/constellationService.ts";
import { buildThreads } from "../utils/threads.ts";
import BoardStars from "./BoardStars.tsx";
import BoardThreads from "./BoardThreads.tsx";
import PinCard from "./PinCard.tsx";
import "../styles/pin-board.css";

function getCategoryOf(entries: SavedEntry[], entryId: string) {
  const entry = entries.find(({ id }) => id === entryId);
  return entry ? getCategory(entry.category).value : "";
}

interface PinBoardProps {
  entries: SavedEntry[];
  // Whose board it is, which decides where its stars stand
  ownerId: string;
  onRemove?: (entryId: string) => Promise<void>;
}

export default function PinBoard({ entries, ownerId, onRemove }: PinBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  // Two, so the mouse leaving one card doesn't put out the thread of the focused one
  const [hoveredId, setHoveredId] = useState("");
  const [focusedId, setFocusedId] = useState("");

  const places = useBoardPlaces(boardRef, entries.map(({ id }) => id).join());
  // The board re-renders on every hover; the threads only change with the places
  const threads = useMemo(() => buildThreads(entries, places), [entries, places]);
  // Looked up each time: a card that has just been taken out lights nothing any more
  const litCategory = getCategoryOf(entries, hoveredId) || getCategoryOf(entries, focusedId);

  return (
    <>
      <div ref={boardRef} className="pin-board">
        <BoardStars seed={ownerId} />
        <BoardThreads threads={threads} litCategory={litCategory} />
        <ul className="pin-list">
          {entries.map((entry) => (
            <li
              key={entry.id}
              data-pin={entry.id}
              onMouseEnter={() => setHoveredId(entry.id)}
              onMouseLeave={() => setHoveredId("")}
              onFocus={() => setFocusedId(entry.id)}
              onBlur={() => setFocusedId("")}
            >
              <PinCard entry={entry} isLit={getCategory(entry.category).value === litCategory} onRemove={onRemove} />
            </li>
          ))}
        </ul>
      </div>
      <p className="pin-board-legend">
        <Icon name="constellation" size={17} />
        Threads connect entries in the same category.
      </p>
    </>
  );
}
