import { getTextAttributes, hasJoinedLetters } from "../../../shared/utils/writingSystem.ts";
import { isObject, readNumber } from "./readJson.ts";

// In em, and for lines a factor. Undefined = as the design has it.
export interface TextSpacing {
  letters?: number;
  lines?: number;
  paragraph?: number;
}

// The three sliders. usual: how a text looks without them.
export const SPACINGS = {
  letters: { label: "Letters", min: -0.03, max: 0.2, step: 0.01, usual: 0, unit: "em" },
  lines: { label: "Lines", min: 1.15, max: 2.5, step: 0.01, usual: 1.56, unit: "" },
  paragraph: { label: "Paragraphs", min: 0, max: 2, step: 0.05, usual: 0, unit: "em" },
} satisfies Record<keyof TextSpacing, object>;

// The limits of the sliders count here too: with a spacing of 5,000 a reader would see one letter
// per screen
export function getTextSpacing(value: unknown): TextSpacing {
  const spacing = isObject(value) ? value : {};
  const read = (key: keyof TextSpacing) => readNumber(spacing[key], SPACINGS[key].min, SPACINGS[key].max);

  return { letters: read("letters"), lines: read("lines"), paragraph: read("paragraph") };
}

// Only what differs from the usual look is stored. Undefined when nothing does.
export function changeSpacing(spacing: TextSpacing, key: keyof TextSpacing, value: number): TextSpacing | undefined {
  const changed = Object.entries({ ...spacing, [key]: value === SPACINGS[key].usual ? undefined : value }).filter(
    ([, number]) => number !== undefined,
  );
  return changed.length > 0 ? Object.fromEntries(changed) : undefined;
}

// Of one paragraph. Letters that join would be pulled apart, and lines closer than 1.4 would let the
// marks above and below other scripts' letters touch.
export function getBlockSpacing(text: string, { letters, lines }: TextSpacing) {
  const smallest = lines !== undefined && getTextAttributes(text)["data-script"] ? 1.4 : 0;

  return {
    letterSpacing: letters === undefined || hasJoinedLetters(text) ? undefined : `${letters}em`,
    lineHeight: lines === undefined ? undefined : Math.max(lines, smallest),
  };
}
