import { getCategory } from "../../lore/utils/getCategory.ts";

export interface Point {
  x: number;
  y: number;
}

// Where everything is on the board, in pixels from its top left corner
export interface BoardPlaces {
  width: number;
  pinWidth: number;
  // The middle of each star, by entry id
  pins: Record<string, Point>;
}

export interface Thread {
  category: string;
  // It touches the first and the last point of each part: two stars. Between them it turns.
  parts: Point[][];
}

// Pins whose stars are this close in height hang in the same row
const ROW_SLACK = 72;
// How far two threads that run side by side keep apart
const LANE_WIDTH = 14;
const RAIL_WIDTH = 12;

interface Pin extends Point {
  order: number;
}

// Several threads can run down the same gap. Each gets a lane, and a lane is free again below the
// last pin of its thread.
function findLanes(groups: Pin[][]) {
  const lastPins: number[] = [];

  const lanes = groups.map((pins) => {
    const free = lastPins.findIndex((order) => order < pins[0].order);
    const lane = free === -1 ? lastPins.length : free;
    lastPins[lane] = pins[pins.length - 1].order;
    return lane;
  });

  return { lanes, count: lastPins.length };
}

// One column: the threads run down beside the cards, the first one left of them, the next one right
function getRail(lane: number, count: number, columnX: number, { width, pinWidth }: BoardPlaces) {
  const margin = Math.min(columnX, width - columnX) - pinWidth / 2;
  const perSide = Math.ceil(count / 2);
  const step = Math.min(RAIL_WIDTH, (margin - 10) / Math.max(perSide - 1, 1));
  const fromMiddle = pinWidth / 2 + 8 + Math.floor(lane / 2) * step;
  return columnX + (lane % 2 === 0 ? -fromMiddle : fromMiddle);
}

// Lanes lie around the middle of a gap: 0, then one to the right, one to the left, and so on
function getLaneOffset(lane: number, laneStep: number) {
  return Math.ceil(lane / 2) * laneStep * (lane % 2 === 0 ? -1 : 1);
}

function isSameRow(a: Point, b: Point) {
  return Math.abs(a.y - b.y) < ROW_SLACK;
}

// From one star to the next, always through the gaps, so a thread never seems to touch a pin of
// another category
function getTurns(from: Point, to: Point, allPins: Point[], columnStep: number, laneOffset: number, maxLean: number) {
  const distance = to.x - from.x;

  if (isSameRow(from, to)) {
    const between = allPins.filter(
      (pin) => isSameRow(pin, from) && pin.x >= Math.min(from.x, to.x) && pin.x <= Math.max(from.x, to.x),
    );
    return [{ x: (from.x + to.x) / 2, y: Math.min(...between.map((pin) => pin.y)) - 30 }];
  }

  if (Math.abs(distance) < columnStep / 2) {
    // The gap right of the column, or left of the last one
    const isLastColumn = allPins.every((pin) => pin.x < from.x + columnStep / 2);
    const x = from.x + (isLastColumn ? -columnStep : columnStep) / 2 + laneOffset;
    return [
      { x, y: from.y - 15 },
      { x, y: to.y - 63 },
    ];
  }

  const x = from.x + (Math.sign(distance) * columnStep) / 2 + laneOffset;
  const lean = Math.sign(distance) * Math.min(Math.abs(distance) * 0.05, maxLean);
  return [
    { x, y: from.y + 30 },
    { x: x + lean, y: to.y - 85 },
  ];
}

// A thread joins the saved entries of one category, in the order they hang on the board.
// `places`: null until the board has been measured.
export function buildThreads(entries: { id: string; category: string }[], places: BoardPlaces | null): Thread[] {
  if (!places) return [];

  const allPins: Pin[] = [];
  const byCategory = new Map<string, Pin[]>();
  entries.forEach(({ id, category }, order) => {
    if (!places.pins[id]) return;
    const pin = { ...places.pins[id], order };
    const { value } = getCategory(category);
    allPins.push(pin);
    byCategory.set(value, [...(byCategory.get(value) ?? []), pin]);
  });

  const groups = [...byCategory].filter(([, pins]) => pins.length > 1);
  const { lanes, count } = findLanes(groups.map(([, pins]) => pins));
  const leftmost = Math.min(...allPins.map((pin) => pin.x));
  const distances = allPins.map((pin) => pin.x - leftmost).filter((distance) => distance > places.pinWidth / 2);
  // From one column to the next, 0 when there's only one
  const columnStep = distances.length > 0 ? Math.min(...distances) : 0;
  const gap = columnStep - places.pinWidth;
  // A quarter of a lane, so two threads that lean towards each other don't meet
  const leanPart = 1 / 4;
  // The outermost lane still keeps 4 pixels away from the cards
  const laneStep = Math.min(LANE_WIDTH, (gap / 2 - 4) / (Math.ceil((count - 1) / 2) + leanPart));
  const maxLean = count > 1 ? laneStep * leanPart : gap / 6;

  return groups.map(([category, pins], index) => {
    const lane = lanes[index];

    const parts = pins.slice(1).map((to, position) => {
      const from = pins[position];
      let turns;
      if (columnStep === 0) {
        const x = getRail(lane, count, from.x, places);
        turns = [
          { x, y: from.y - 11 },
          { x, y: to.y - 15 },
        ];
      } else {
        turns = getTurns(from, to, allPins, columnStep, getLaneOffset(lane, laneStep), maxLean);
      }
      return [{ x: from.x, y: from.y }, ...turns, { x: to.x, y: to.y }];
    });

    return { category, parts };
  });
}
