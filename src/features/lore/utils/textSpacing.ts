import { isObject, readNumber } from "./readJson.ts";

// In em, and for lines a factor. Undefined = as the design has it.
export interface TextSpacing {
  letters?: number;
  lines?: number;
  paragraph?: number;
}

// The limits of the sliders. They count here too: with a spacing of 5,000 a reader would see one
// letter per screen.
export function getTextSpacing(value: unknown): TextSpacing {
  const spacing = isObject(value) ? value : {};

  return {
    letters: readNumber(spacing.letters, -0.03, 0.2),
    lines: readNumber(spacing.lines, 1.15, 2.5),
    paragraph: readNumber(spacing.paragraph, 0, 2),
  };
}
