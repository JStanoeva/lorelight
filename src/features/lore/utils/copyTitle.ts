import { LORE_TITLE_MAX } from "./loreValidation.ts";

// "The Old Bridge (copy)", then "(copy 2)" and so on. A copy of an entry without a name has none either.
export function getCopyTitle(title: string, takenTitles: string[]) {
  if (!title) {
    return "";
  }

  for (let number = 1; ; number++) {
    const ending = number === 1 ? " (copy)" : ` (copy ${number})`;
    // Array.from keeps an emoji whole, and counts it as one like the database does
    const start = Array.from(title).slice(0, LORE_TITLE_MAX - ending.length).join("").trimEnd();

    if (!takenTitles.includes(start + ending)) {
      return start + ending;
    }
  }
}
