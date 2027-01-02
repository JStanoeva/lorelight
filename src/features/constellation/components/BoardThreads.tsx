import type { Thread } from "../utils/threads.ts";

interface BoardThreadsProps {
  threads: Thread[];
  litCategory: string;
}

// No viewBox: the drawing covers the board, so the measured places fit as they are
export default function BoardThreads({ threads, litCategory }: BoardThreadsProps) {
  return (
    <svg className="board-threads" aria-hidden="true" focusable="false">
      {threads.map(({ category, parts }) => (
        <g key={category} data-category={category} data-lit={category === litCategory || undefined}>
          <path d={parts.map((part) => `M${part.map(({ x, y }) => `${x} ${y}`).join("L")}`).join("")} />
          {parts.flatMap((part, index) =>
            part.slice(1, -1).map(({ x, y }, turn) => <circle key={`${index} ${turn}`} cx={x} cy={y} r="3" />),
          )}
        </g>
      ))}
    </svg>
  );
}
