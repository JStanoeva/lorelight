const HEART_PATH = "M12 19.5s-7-4.3-7-9.6A3.9 3.9 0 0 1 12 7.6a3.9 3.9 0 0 1 7 2.3c0 5.3-7 9.6-7 9.6z";
const STAR_FIVE_PATH = "M12 2l3 6.4 7 1-5.1 5 .9 7-5.8-3.3-6 3.3 1-7-5-5 7-1z";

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
  folder: { path: "M2 6a2 2 0 0 1 2-2h6l2 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z" },
  newFolder: { path: "M3 19V5a1 1 0 0 1 1-1h5l3 3h8a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z M12 10.5v6 M9 13.5h6" },
  move: { path: "M2 7V5a1 1 0 0 1 1-1h6l3 3h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-1 M2 13h13 M11 9l4 4-4 4" },
  copy: { path: "M9 9h12v12H9z M5 15H3V3h12v2" },
  arrowUp: { path: "M5 12l7-7 7 7 M12 5v15" },
  arrowLeft: { path: "M20 12H4 M11 5l-7 7 7 7" },
  arrowRight: { path: "M3 12h18 M14 5l7 7-7 7" },
  arrowDown: { path: "M5 12l7 7 7-7 M12 19V4" },
  undo: { path: "M8.5 5L4 9.5 8.5 14 M4 9.5h10a5 5 0 0 1 0 10h-3.5" },
  redo: { path: "M15.5 5L20 9.5 15.5 14 M20 9.5H10a5 5 0 0 0 0 10h3.5" },
  page: { path: "M6 3h8l5 5v13H5V3h1 M14 3v6h5 M9 13h6 M9 17h5" },
  lock: { path: "M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3" },
  plus: { path: "M12 5v14 M5 12h14" },
  settings: {
    path: "M10.3 2h3.4l.6 2.4 1.5.6 2.2-1.2 2.3 2.4-1.2 2.1.6 1.5 2.3.6v3.2l-2.3.6-.6 1.5 1.2 2.1-2.3 2.4-2.2-1.2-1.5.6-.6 2.4h-3.4l-.6-2.4-1.5-.6L6 20.2l-2.3-2.4 1.2-2.1-.6-1.5-2.3-.6v-3.2l2.3-.6.6-1.5-1.2-2.1L6 3.8 8.2 5l1.5-.6z M15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0z",
  },
  pencil: { path: "M16 4l4 4 M4 20l5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L5 15z" },
  photo: {
    path: "M4 3h16q1 0 1 1v16q0 1-1 1H4q-1 0-1-1V4q0-1 1-1z M3 18l6-7 5 6 3-3 4 5 M17 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0z",
  },
  trash: { path: "M3 6h18 M9 6V3h6v3 M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6 M10 10v7 M14 10v7" },
  close: { path: "M6.5 6.5l11 11 M17.5 6.5l-11 11" },
  check: { path: "M5 12.5l4.5 4.5L19 7.5" },
  more: { path: "M6 12h.01 M12 12h.01 M18 12h.01", strokeWidth: 3 },
  grip: { path: "M9 5h.1 M15 5h.1 M9 12h.1 M15 12h.1 M9 19h.1 M15 19h.1", strokeWidth: 3.2 },
  closeSidebar: { path: "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M9 4v16 M16 9l-3 3 3 3" },
  openSidebar: { path: "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M9 4v16 M14 9l3 3-3 3" },
  expandAll: { path: "M7 8l5-5 5 5 M7 16l5 5 5-5" },
  collapseAll: { path: "M7 3l5 5 5-5 M7 21l5-5 5 5" },
  search: { path: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z M15.5 15.5L20 20" },
  menu: { path: "M3.5 6h17 M3.5 12h17 M3.5 18h17" },
  person: { path: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M4 21q0-6 8-6t8 6z" },
  logout: { path: "M10 3.5H5.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2H10 M10 12h10.5 M15.5 7l5 5-5 5" },
  heart: { path: HEART_PATH },
  heartFilled: { path: HEART_PATH, filled: true },
  star: { path: "M12 2.5l2.1 7.4 7.4 2.1-7.4 2.1-2.1 7.4-2.1-7.4L2.5 12l7.4-2.1z", filled: true },
  eye: { path: "M2.5 12S6 5.75 12 5.75 21.5 12 21.5 12 18 18.25 12 18.25 2.5 12 2.5 12z M12 14.75a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5z" },
  eyeOff: { path: "M3.5 3.5l17 17 M9.6 5.95A9.3 9.3 0 0 1 12 5.75c6 0 9.5 6.25 9.5 6.25a16 16 0 0 1-2.4 3 M5.3 8.5A15.5 15.5 0 0 0 2.5 12S6 18.25 12 18.25a9 9 0 0 0 3.2-.6 M13.3 14.45A2.75 2.75 0 0 1 9.5 10.8" },
  book: { path: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1z M12 6v14" },
  globe: { path: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M3 12h18 M12 3q-8 9 0 18 8-9 0-18z" },
  sort: { path: "M3 6h12 M3 11h9 M3 16h6 M18 5v15 M14 16l4 4 4-4" },
  filter: { path: "M3 6h18 M3 12h18 M3 18h18 M7 4v4 M16 10v4 M9 16v4" },
  grid: { path: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z" },
  list: { path: "M8 5h13 M8 12h13 M8 19h13 M3 5h.7 M3 12h.7 M3 19h.7" },
  constellation: {
    path: "M5 8l8 7 6-10 M7 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0z M15 15a2 2 0 1 1-4 0 2 2 0 0 1 4 0z M21 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0z M4 18v4 M2 20h4 M10 3v4 M8 5h4 M20 16v4 M18 18h4",
  },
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
  starEight: { path: "M12 1l2 7 6-4-4 6 7 2-7 2 4 6-6-4-2 7-2-7-6 4 4-6-7-2 7-2-4-6 6 4z" },
  diamond: { path: "M12 4l7 8-7 8-7-8z" },
  focus: { path: "M8 3H3v5 M16 3h5v5 M3 16v5h5 M21 16v5h-5" },
  starFive: { path: STAR_FIVE_PATH },
  starFiveFilled: { path: STAR_FIVE_PATH, filled: true },
  mountain: { path: "M2 19l8-15 5 10 3-6 5 11z M7 10l3 2 3-2" },
  shield: { path: "M12 2q4 3 9 3v6q0 7-9 11-9-4-9-11V5q5 0 9-3z M12 5v14" },
  hourglass: { path: "M5 3h14 M5 21h14 M7 3v4l10 10v4 M17 3v4L7 17v4" },
  lyre: {
    path: "M6 4Q1 13 9 18h6q8-5 3-14 M5 6h14 M9 6v10 M12 6v12 M15 6v10 M12 18v3 M8 21h8 M5 3h2 M17 3h2",
  },
  gem: { path: "M3 9l4-5h10l4 5-9 12z M3 9h18 M12 21L8 9l4-5 4 5z" },
  paw: {
    path: "M5 17q-1-3 7-7 8 4 7 7-1 4-7 2-6 2-7-2z M2 9a1.5 2 0 1 1 3 0 1.5 2 0 1 1-3 0z M7 5a1.5 2 0 1 1 3 0 1.5 2 0 1 1-3 0z M14 5a1.5 2 0 1 1 3 0 1.5 2 0 1 1-3 0z M19 9a1.5 2 0 1 1 3 0 1.5 2 0 1 1-3 0z",
  },
  coins: {
    path: "M3 8a6 3 0 1 1 12 0 6 3 0 1 1-12 0z M3 8v8q0 3 6 3 M3 12q0 3 6 3 M15 8v2 M21 16a5 5 0 1 1-10 0 5 5 0 1 1 10 0z M16 14v4",
  },
  text: { path: "M4 7V4h16v3 M12 4v16 M8 20h8" },
  detail: { path: "M3 5h18v14H3z M3 12h18 M10 5v14" },
  link: { path: "M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2 M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2" },
  quote: {
    path: "M10 6H5a2 2 0 0 0-2 2v5h5q0 4-5 5 M10 6v7q0 5-7 7 M21 6h-5a2 2 0 0 0-2 2v5h5q0 4-5 5 M21 6v7q0 5-7 7",
  },
  table: { path: "M3 4h18v16H3z M3 9h18 M3 14.5h18 M11 4v16" },
  spoiler: { path: "M2 12Q12-3 22 12 12 27 2 12z M9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0z" },
  divider: { path: "M3 12h5 M16 12h5 M12 9l3 3-3 3-3-3z" },
  // Arranging the fields of an entry
  fullWidth: { path: "M3 5h18v14H3z" },
  pair: { path: "M3 5h18v14H3z M12 5v14" },
  swap: { path: "M3 8h17l-4-4 M21 16H4l4 4" },
  wrapLeft: { path: "M3 5h8v8H3z M15 5h6 M15 10h6 M15 15h6 M3 19h18" },
  wrapRight: { path: "M13 5h8v8h-8z M3 5h6 M3 10h6 M3 15h6 M3 19h18" },
  alignLeft: { path: "M3 5h18 M3 10h11 M3 15h18 M3 20h12" },
  alignCenter: { path: "M3 5h18 M7 10h10 M3 15h18 M6 20h12" },
  alignRight: { path: "M3 5h18 M10 10h11 M3 15h18 M9 20h12" },
  alignTop: { path: "M3 4h18 M6 8h4v12H6z M14 8h4v6h-4z" },
  alignMiddle: { path: "M3 12h3 M10 12h4 M18 12h3 M6 4h4v16H6z M14 8h4v8h-4z" },
  alignBottom: { path: "M3 20h18 M6 4h4v12H6z M14 10h4v6h-4z" },
  // Formatting a text
  heading: { path: "M5 4v16 M19 4v16 M5 12h14" },
  number: { path: "M10 3L6 21 M18 3l-4 18 M4 9h17 M3 15h17" },
  calendar: {
    path: "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2z M3 10h18 M8 3v4 M16 3v4 M8 14h2 M14 14h2 M8 17h2",
  },
  numbers: { path: "M9 5h12 M9 12h12 M9 19h12 M2 4l2-1v5 M2 13q3-3 3 0l-3 4h3" },
  clear: { path: "M5 4h14 M13 4l-4 16 M5 20h8 M16 14l6 6 M22 14l-6 6" },
  nothing: { path: "M5 19L19 5" },
  alignAuto: { path: "M10 20V4 M15 4v16 M19 4H8a5 5 0 0 0 0 10h2" },
  spacing: { path: "M5 4v16 M2 7l3-3 3 3 M2 17l3 3 3-3 M11 5h11 M11 12h8 M11 19h11" },
  tag: { path: "M4 3h7l10 10-8 8L3 11V4z M8 8h.1" },
  wand: { path: "M3 18L13 8l3 3L6 21z M10 11l3 3 M5 3v5 M2.5 5.5h5 M19 3v4 M17 5h4 M19 14v6 M16 17h6" },
} satisfies Record<string, IconShape>;

export type IconName = keyof typeof ICONS;
