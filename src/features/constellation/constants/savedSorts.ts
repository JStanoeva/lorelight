import type { LoreSort } from "../../lore/constants/sortOptions.ts";

// The catalogue's three orders, by the day an entry was saved instead of the day it was written
export const SAVED_SORTS: { value: LoreSort; label: string }[] = [
  { value: "newest", label: "Last saved" },
  { value: "oldest", label: "Oldest first" },
  { value: "title", label: "Title A–Z" },
];
