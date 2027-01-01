type Keys = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;

// Ctrl and a letter, or ⌘ on a Mac. A keyboard set to another script gives its own letter, so there
// the key itself counts.
export function isShortcut(event: Keys, letter: string, withShift = false) {
  const isCommand = (event.ctrlKey || event.metaKey) && !event.altKey && event.shiftKey === withShift;
  const isLatin = /^[a-z]$/i.test(event.key);
  return isCommand && (isLatin ? event.key.toLowerCase() === letter : event.code === `Key${letter.toUpperCase()}`);
}

// As it's written on a button
export function getShortcutName(letter: string) {
  return /Mac|iPhone|iPad/.test(navigator.platform) ? `⌘ ${letter}` : `Ctrl + ${letter}`;
}
