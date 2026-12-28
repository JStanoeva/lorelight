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
  lock: { path: "M7.5 11h9a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z M9 11V8.2a3 3 0 0 1 6 0V11" },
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
} satisfies Record<string, IconShape>;

export type IconName = keyof typeof ICONS;
