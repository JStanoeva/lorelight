import LoreCard from "./LoreCard.tsx";
import type { LoreCardEntry } from "./LoreCard.tsx";

// Each item is a flex box, so every card in a row stretches to the tallest one.
export default function LoreGrid({ entries }: { entries: LoreCardEntry[] }) {
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map((entry) => (
        <li key={entry.id} className="flex min-w-0">
          <LoreCard entry={entry} variant="catalog" />
        </li>
      ))}
    </ul>
  );
}
