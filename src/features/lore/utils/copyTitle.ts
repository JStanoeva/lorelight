import { LORE_TITLE_MAX } from "./loreValidation.ts";

// "The Old Bridge (copy)", then "(copy 2)" and so on
export function getCopyTitle(title: string, takenTitles: string[]) {
  for (let number = 1; ; number++) {
    const ending = number === 1 ? " (copy)" : ` (copy ${number})`;
    // Array.from keeps an emoji whole, and counts it as one like the database does
    const start = Array.from(title).slice(0, LORE_TITLE_MAX - ending.length).join("").trimEnd();

    if (!takenTitles.includes(start + ending)) {
      return start + ending;
    }
  }
}
