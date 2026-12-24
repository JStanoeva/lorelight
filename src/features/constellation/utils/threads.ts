import { createRandom, hashString } from "../../../shared/utils/seededRandom.ts";
import { LORE_CATEGORIES } from "../../lore/constants/categories.ts";
import { getCategory } from "../../lore/utils/getCategory.ts";

interface Point {
  x: number;
  y: number;
}

interface PinPoint extends Point {
  id: string;
}

// Pin centres by entry id
export type PinPositions = Record<string, Point>;

interface CategorizedEntry {
  id: string;
  category: string;
}

export interface Thread {
  key: string;
  category: string;
  colorClassName: string;
  path: string;
}

// The furthest a thread bows away from the straight line between its two pins, in pixels
const MAX_BOW = 44;

function round(value: number) {
  return Math.round(value * 10) / 10;
}

// { character: 3, location: 2 }; an unknown category counts as "Other" (getCategory)
export function countByCategory(entries: Pick<CategorizedEntry, "category">[]) {
  const counts: Record<string, number> = {};
  entries.forEach((entry) => {
    const { value } = getCategory(entry.category);
    counts[value] = (counts[value] ?? 0) + 1;
  });
  return counts;
}

// Prim's algorithm: each round joins the nearest unconnected point, so cards thread to near
// neighbours without loops instead of zigzagging. Returns index pairs into `points`.
function minimumSpanningTree(points: Point[]) {
  const edges: [number, number][] = [];
  const isConnected = points.map((_, index) => index === 0);

  for (let added = 1; added < points.length; added += 1) {
    let best: { fromIndex: number; toIndex: number; length: number } | null = null;
    for (let fromIndex = 0; fromIndex < points.length; fromIndex += 1) {
      for (let toIndex = 0; toIndex < points.length; toIndex += 1) {
        if (isConnected[fromIndex] && !isConnected[toIndex]) {
          const from = points[fromIndex];
          const to = points[toIndex];
          const length = Math.hypot(to.x - from.x, to.y - from.y);
          if (!best || length < best.length) {
            best = { fromIndex, toIndex, length };
          }
        }
      }
    }
    if (!best) {
      break;
    }
    isConnected[best.toIndex] = true;
    edges.push([best.fromIndex, best.toIndex]);
  }

  return edges;
}

// A quadratic curve that bows upwards, into the gap above a row. The bow is seeded from both ids,
// so the same two pins always get the same curve and the threads don't all bend alike.
function curvedPath(start: PinPoint, end: PinPoint) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy) || 1;

  // A unit vector at a right angle to the straight line, turned so it points up
  let normalX = dy / length;
  let normalY = -dx / length;
  if (normalY > 0) {
    normalX = -normalX;
    normalY = -normalY;
  }

  const random = createRandom(hashString(`${start.id}|${end.id}`));
  const bow = Math.min(MAX_BOW, length * (0.08 + random() * 0.08));
  const controlX = (start.x + end.x) / 2 + normalX * bow;
  const controlY = (start.y + end.y) / 2 + normalY * bow;

  return `M${round(start.x)} ${round(start.y)} Q${round(controlX)} ${round(controlY)} ${round(end.x)} ${round(end.y)}`;
}

// `pins`: the star-pin centres from usePinPositions, null until measured
export function buildThreads(entries: CategorizedEntry[], pins: PinPositions | null) {
  if (!pins) {
    return [];
  }

  const threads: Thread[] = [];

  LORE_CATEGORIES.forEach((category) => {
    const points = entries
      .filter((entry) => getCategory(entry.category).value === category.value && pins[entry.id])
      .map((entry) => ({ id: entry.id, x: pins[entry.id].x, y: pins[entry.id].y }));

    minimumSpanningTree(points).forEach(([fromIndex, toIndex]) => {
      const start = points[fromIndex];
      const end = points[toIndex];
      threads.push({
        key: `${start.id}|${end.id}`,
        category: category.value,
        colorClassName: category.starClassName,
        path: curvedPath(start, end),
      });
    });
  });

  return threads;
}
