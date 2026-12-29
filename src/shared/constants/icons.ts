const HEART_PATH = "M12 19.5s-7-4.3-7-9.6A3.9 3.9 0 0 1 12 7.6a3.9 3.9 0 0 1 7 2.3c0 5.3-7 9.6-7 9.6z";
const STAR_PATH = "M12 2.5l2.1 7.4 7.4 2.1-7.4 2.1-2.1 7.4-2.1-7.4L2.5 12l7.4-2.1z";

export interface IconShape {
  path: string;
  strokeWidth?: number;
  filled?: boolean;
}

// `satisfies` checks every icon but keeps the exact names, so IconName lists them all.
export const ICONS = {
  chevronRight: { path: "M9 6l6 6-6 6" },
  chevronLeft: { path: "M15 6l-6 6 6 6" },
  chevronDown: { path: "M6 9l6 6 6-6" },
  folder: { path: "M3.5 7.5a2 2 0 0 1 2-2h3.6l2 2h7.4a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" },
  page: { path: "M7 3.5h6.5l4.5 4.5v12.5H7z M13.5 3.5V8H18 M10 13h5 M10 16.5h5" },
  lock: { path: "M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3" },
  plus: { path: "M12 5v14 M5 12h14" },
  pencil: { path: "M4.5 19.5h4l10-10-4-4-10 10z M13 7l4 4" },
  trash: { path: "M4.5 7h15 M10 11v5.5 M14 11v5.5 M6.5 7l.9 12.5h9.2L17.5 7 M9.5 7V4.5h5V7" },
  close: { path: "M6.5 6.5l11 11 M17.5 6.5l-11 11" },
  check: { path: "M5 12.5l4.5 4.5L19 7.5" },
  more: { path: "M6 12h.01 M12 12h.01 M18 12h.01", strokeWidth: 3 },
  sidebar: { path: "M4.5 5h15v14h-15z M9.5 5v14" },
  search: { path: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z M15.5 15.5L20 20" },
  menu: { path: "M3.5 6h17 M3.5 12h17 M3.5 18h17" },
  person: { path: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M4 21q0-6 8-6t8 6z" },
  logout: { path: "M10 3.5H5.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2H10 M10 12h10.5 M15.5 7l5 5-5 5" },
  heart: { path: HEART_PATH },
  heartFilled: { path: HEART_PATH, filled: true },
  star: { path: STAR_PATH, filled: true },
  starOutline: { path: STAR_PATH },
  eye: { path: "M2.5 12S6 5.75 12 5.75 21.5 12 21.5 12 18 18.25 12 18.25 2.5 12 2.5 12z M12 14.75a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5z" },
  book: { path: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1z M12 6v14" },
  globe: { path: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M3 12h18 M12 3q-8 9 0 18 8-9 0-18z" },
  sort: { path: "M3 6h12 M3 11h9 M3 16h6 M18 5v15 M14 16l4 4 4-4" },
  grid: { path: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z" },
  list: { path: "M8 5h13 M8 12h13 M8 19h13 M3 5h.7 M3 12h.7 M3 19h.7" },
  moon: { path: "M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11z" },
  sun: {
    path: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5L19 19 M5 19l1.5-1.5 M17.5 6.5L19 5",
  },
  planet: { path: "M18 13A6.2 6.2 0 1 1 6 11a6.2 6.2 0 0 1 12 2z M6 11Q-6 23 14 14 28 6 17 7" },
  leaf: { path: "M4 20L15 9 M6 18C-2 7 14 6 20 3 20 16 16 21 6 18z" },
  wave: { path: "M2 10C7 9 7 2 15 4Q20 5 20 10C17 7 13 7 12 12 M2 15q3 0 6-3 4 6 8 2 3-2 6 0 M3 19q3 1 5-1 4 4 8 0 2-1 5 0" },
  snow: {
    path: "M12 2v20 M3.3 7l17.4 10 M3.3 17L20.7 7 M9 4l3 3 3-3 M9 20l3-3 3 3 M4 11l4-1-1-4 M20 13l-4 1 1 4 M4 13l4 1-1 4 M20 11l-4-1 1-4",
  },
  flare: { path: "M12 1C13.4 9 14 10 21 12 14 14 13 14 12 23 11 14 10 14 3 12 10 10 11 10 12 1z" },
  starFive: { path: "M12 2l3 6.4 7 1-5.1 5 .9 7-5.8-3.3-6 3.3 1-7-5-5 7-1z" },
} satisfies Record<string, IconShape>;

export type IconName = keyof typeof ICONS;
