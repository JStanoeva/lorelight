// How far the toolbar stays from the words, and from the edges of the window
const GAP = 8;
const EDGE = 6;

interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

// Where the toolbar stands for the selected words. `view`: the part of the window where nothing else
// covers it. Null when the words have been scrolled out of it.
export function getToolbarPlace(words: Box, size: { width: number; height: number }, view: Box, isBelow = false) {
  if (words.bottom < view.top || words.top > view.bottom) {
    return null;
  }

  const above = words.top - GAP - size.height;
  const below = words.bottom + GAP;
  const spots = [above, below].filter((top) => top >= view.top && top + size.height <= view.bottom - EDGE);
  // Words that fill the window: then it lies on them
  const top = (isBelow ? spots.at(-1) : spots[0]) ?? (isBelow ? view.bottom : words.top);

  return {
    left: Math.round(clamp((words.left + words.right - size.width) / 2, view.left + EDGE, view.right - size.width - EDGE)),
    top: Math.round(clamp(top, view.top, view.bottom - size.height - EDGE)),
  };
}
