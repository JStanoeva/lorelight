import type { IconName } from "../../../shared/constants/icons.ts";

// The colours a writer can give to words, highlights, spoilers, quotes and dividers. Entries keep
// the name; index.css has a shade of it for light and for dark.
export const TONES = ["gold", "rose", "plum", "blue", "teal", "sage", "black", "white"] as const;
export type Tone = (typeof TONES)[number];

// The small symbols on highlights and dividers
export const SYMBOLS = {
  flare: "flare",
  star: "starFive",
  compass: "starEight",
  diamond: "diamond",
  moon: "moon",
  none: null,
} satisfies Record<string, IconName | null>;
export type SymbolName = keyof typeof SYMBOLS;

export function readTone(value: unknown): Tone | undefined {
  return TONES.find((tone) => tone === value);
}

export function readSymbol(value: unknown): SymbolName | undefined {
  return (Object.keys(SYMBOLS) as SymbolName[]).find((name) => name === value);
}
