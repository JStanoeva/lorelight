import type { IconName } from "../../../shared/constants/icons.ts";
import type { LineAlign, LineSize } from "../utils/formatText.ts";
import { TONES } from "../utils/fieldStyle.ts";
import type { SymbolName, Tone } from "../utils/fieldStyle.ts";

// One button of a ChoiceRow. It shows one of the last four, and its label as a tooltip.
export interface Choice<Value> {
  value: Value;
  label: string;
  text?: string;
  icon?: IconName;
  tone?: Tone;
  symbol?: SymbolName;
}

export const VALUE_CHOICES: Choice<string>[] = [
  { value: "detail", label: "Text", text: "Text" },
  { value: "number", label: "Number", text: "Number" },
  { value: "date", label: "Date", text: "Date" },
];

export const SIZE_CHOICES: Choice<LineSize>[] = [
  { value: 0, label: "Regular text", text: "Text" },
  { value: 1, label: "Heading 1", text: "H1" },
  { value: 2, label: "Heading 2", text: "H2" },
  { value: 3, label: "Heading 3", text: "H3" },
];

export const TONE_CHOICES: Choice<Tone>[] = TONES.map((tone) => ({
  value: tone,
  label: tone[0].toUpperCase() + tone.slice(1),
  tone,
}));

export const SYMBOL_CHOICES: Choice<SymbolName>[] = [
  { value: "flare", label: "Four-point star", symbol: "flare" },
  { value: "star", label: "Five-point star", symbol: "star" },
  { value: "compass", label: "Eight-point star", symbol: "compass" },
  { value: "diamond", label: "Diamond", symbol: "diamond" },
  { value: "moon", label: "Crescent moon", symbol: "moon" },
  { value: "none", label: "No symbol", icon: "nothing" },
];

export const ALIGN_CHOICES: Choice<LineAlign>[] = [
  { value: "auto", label: "Automatic alignment", icon: "alignAuto" },
  { value: "left", label: "Align text left", icon: "alignLeft" },
  { value: "center", label: "Center text", icon: "alignCenter" },
  { value: "right", label: "Align text right", icon: "alignRight" },
];
