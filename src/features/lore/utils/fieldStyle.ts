import type { IconName } from "../../../shared/constants/icons.ts";
import type { JsonObject } from "./readJson.ts";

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

// The colour and the symbol of a field, or those its kind starts with
export function getFieldTone(field: JsonObject): Tone {
  return readTone(field.tone) ?? (field.type === "spoiler" ? "plum" : "gold");
}

export function getFieldSymbol(field: JsonObject): SymbolName {
  const names = Object.keys(SYMBOLS) as SymbolName[];
  return names.find((name) => name === field.mark) ?? (field.type === "divider" ? "diamond" : "flare");
}
