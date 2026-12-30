// How far the toolbar stays from the words, and from the edges of the window
const GAP = 8;
const EDGE = 6;

interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

// How the list of entries stands to the cursor, and how low it can get before it changes the side
const LIST_SHIFT = 12;
const LIST_HEIGHT_MIN = 135;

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

// Where a list stands that belongs to the cursor: under its line, or over it in a table, whose next
// cells stay in view then. A list with too little room gets lower and scrolls.
export function getListPlace(cursor: Box, size: { width: number; height: number }, view: Box, isInTable = false) {
  if (cursor.bottom < view.top || cursor.top > view.bottom) {
    return null;
  }

  const gap = isInTable ? 17 : EDGE;
  const above = cursor.top - gap - view.top - EDGE;
  const below = view.bottom - EDGE - cursor.bottom - gap;
  const isUnder = isInTable
    ? above < Math.min(LIST_HEIGHT_MIN, size.height) && below > above
    : below >= size.height || below >= above;
  const height = Math.max(0, Math.min(size.height, isUnder ? below : above));

  return {
    left: Math.round(clamp(cursor.left - LIST_SHIFT, view.left + EDGE, view.right - size.width - EDGE)),
    top: Math.round(isUnder ? cursor.bottom + gap : cursor.top - gap - height),
    height: Math.floor(height),
  };
}
