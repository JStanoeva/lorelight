import type { Destination } from "./arrangeFields.ts";

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Point {
  x: number;
  y: number;
}

// A row as it stands on the page
export interface RowBox {
  box: Box;
  // A single text, which can flow around a picture
  isText: boolean;
  // The side of a picture with text beside it
  side?: "left" | "right";
  fields: { id: string; box: Box }[];
}

export interface FieldDrop {
  anchorId: string;
  place: Destination;
  // Where to show it, and as what
  mark: Box;
  look: "line" | "beside" | "swap" | "wrap";
  side?: "left" | "right";
}

// The height of the zones above and below a row, in pixels, and the most they take of a low one
const EDGE = 55;
const EDGE_SHARE = 0.27;
const LINE = 2;
const PICTURE_GAP = 20;

const getBottom = ({ top, height }: Box) => top + height;
const getRight = ({ left, width }: Box) => left + width;

function contains(box: Box, { x, y }: Point) {
  return x >= box.left && x <= getRight(box) && y >= box.top && y <= getBottom(box);
}

function getDistance(box: Box, { x, y }: Point) {
  return Math.max(box.left - x, x - getRight(box), 0) + Math.max(box.top - y, y - getBottom(box), 0);
}

function getNearest<Item extends { box: Box }>(items: Item[], point: Point) {
  return items.reduce((best, item) => (getDistance(item.box, point) < getDistance(best.box, point) ? item : best));
}

// The box of a text reaches under the picture beside it. This is what's left of it.
function getFreeBox({ box, isText }: RowBox, rows: RowBox[], draggedId: string): Box {
  const picture = rows.find(
    (row) => row.side && row.fields[0].id !== draggedId && row.box.top < getBottom(box) && box.top < getBottom(row.box),
  );
  if (!isText || !picture) return box;

  const left = picture.side === "left" ? getRight(picture.box) + PICTURE_GAP : box.left;
  const right = picture.side === "right" ? picture.box.left - PICTURE_GAP : getRight(box);
  return { ...box, left, width: right - left };
}

function getLine(box: Box, place: "above" | "below"): Box {
  return { ...box, top: place === "above" ? box.top - 5 : getBottom(box) + 3, height: LINE };
}

function getOwnRow({ box, fields }: RowBox, place: "above" | "below"): FieldDrop {
  return { anchorId: fields[0].id, place, mark: getLine(box, place), look: "line" };
}

interface DropPage {
  isRtl: boolean;
  // In a narrow column fields stand below each other, also those of one row
  isStacked: boolean;
}

// What happens to something that's dropped at this point: near the upper or lower edge of a row it
// gets a row of its own, near the side of a field it goes beside it, and in the middle they swap.
// Whether that's possible is for placeField to say.
export function getFieldDrop(
  allRows: RowBox[],
  point: Point,
  dragged: { id: string; isPicture: boolean },
  { isRtl, isStacked }: DropPage,
): FieldDrop | null {
  if (allRows.length === 0) return null;

  const rows = allRows.map((row) => ({ ...row, box: getFreeBox(row, allRows, dragged.id) }));
  const getHalf = ({ box }: RowBox) => (point.y < box.top + box.height / 2 ? "above" : "below");
  const under = rows.filter(({ box }) => contains(box, point));
  const row = under.find(({ isText }) => !isText) ?? under[0];

  if (!row) {
    // In the margins, where the dots are
    const beside = rows.filter(({ box }) => point.y >= box.top && point.y <= getBottom(box));
    if (beside.length > 0) {
      const nearest = getNearest(beside, point);
      return getOwnRow(nearest, getHalf(nearest));
    }

    const next = rows.find(({ box }) => box.top > point.y);
    return next ? getOwnRow(next, "above") : getOwnRow(rows[rows.length - 1], "below");
  }

  const { box, fields, isText } = row;
  const [first] = fields;
  const edge = Math.min(EDGE, box.height * EDGE_SHARE);
  const fromTop = point.y - box.top;
  const isAtEdge = fromTop < edge || fromTop > box.height - edge;
  if (isAtEdge || (isStacked && fields.length === 1)) {
    return getOwnRow(row, getHalf(row));
  }

  // Storage knows start and end, the pointer left and right
  const fromLeft = (point.x - box.left) / box.width;
  if (isText && dragged.isPicture && dragged.id !== first.id && (fromLeft < 0.24 || fromLeft > 0.76)) {
    const side = fromLeft < 0.24 ? "left" : "right";
    const width = box.width * 0.42;
    const left = side === "left" ? box.left : getRight(box) - width;
    return {
      anchorId: first.id,
      place: (side === "left") === isRtl ? "wrapEnd" : "wrapStart",
      mark: { left, top: box.top, width, height: Math.min(145, box.height) },
      look: "wrap",
      side,
    };
  }

  if (fields.length === 1) {
    const side = fromLeft < 0.5 ? "left" : "right";
    return {
      anchorId: first.id,
      place: (side === "left") === isRtl ? "after" : "before",
      mark: box,
      look: "beside",
      side,
    };
  }

  const near = getNearest(fields, point);
  const canJoin = fields.length < 4 && !fields.some(({ id }) => id === dragged.id);
  const across = (point.x - near.box.left) / near.box.width;
  const down = (point.y - near.box.top) / near.box.height;
  const fromNear = isStacked ? down : across;
  if (canJoin && (fromNear < 0.3 || fromNear > 0.7)) {
    const isBefore = fromNear < 0.3;
    if (isStacked) {
      const mark = getLine(near.box, isBefore ? "above" : "below");
      return { anchorId: near.id, place: isBefore ? "before" : "after", mark, look: "line" };
    }
    return {
      anchorId: near.id,
      place: isBefore === isRtl ? "after" : "before",
      mark: { left: isBefore ? near.box.left - 12 : getRight(near.box) + 10, top: box.top, width: LINE, height: box.height },
      look: "line",
    };
  }

  return { anchorId: near.id, place: "swap", mark: near.box, look: "swap" };
}

export interface Gap {
  // A field of the row above it. Null: above the first row.
  belowId: string | null;
  // The middle of the gap
  x: number;
  y: number;
}

const getMiddle = ({ left, width }: Box) => left + width / 2;

// The gap between two rows that the pointer is in or near. There a new field can go.
export function getGap(rows: RowBox[], list: Box, { x, y }: Point): Gap | null {
  if (rows.length === 0 || x < list.left || x > getRight(list)) return null;

  const { top } = rows[0].box;
  if (y < top) return y > top - 18 ? { belowId: null, x: getMiddle(list), y: top - 12 } : null;

  let picture: RowBox | undefined;
  for (const [index, row] of rows.slice(0, -1).entries()) {
    const next = rows[index + 1];
    if (row.side) picture = row;

    // A text beside a picture begins before the picture ends
    const pictureEnd = picture ? getBottom(picture.box) : 0;
    const isBeside = next.isText && next.box.top < pictureEnd;
    const end = isBeside ? getBottom(row.box) : Math.max(getBottom(row.box), pictureEnd);
    const middle = (end + next.box.top) / 2;

    if (next.box.top >= end - 1 && Math.abs(y - middle) <= Math.max(11, (next.box.top - end) / 2)) {
      const offset = isBeside && picture ? picture.box.width / 2 : 0;
      return {
        belowId: row.fields[0].id,
        x: getMiddle(list) + (picture?.side === "right" ? -offset : offset),
        y: middle,
      };
    }
  }

  return null;
}
