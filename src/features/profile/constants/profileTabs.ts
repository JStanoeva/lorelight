export type ProfileCollection = "projects" | "lore" | "constellation" | "appreciated";

export type DateField = "created_at" | "updated_at" | "last_edited_at" | "saved_at" | "appreciated_at";

export interface ProfileTab {
  value: ProfileCollection;
  label: string;
  dateField: DateField;
  nouns: { one: string; other: string };
  panelTitle: string;
  listHeading?: string;
  allTitlePrefix: string;
  ownerNote: string;
  allOwnerNote: string;
  ownerEmpty: { title: string; text: string; action: { to: string; label: string } };
  visitorEmpty: { title: string; textAfterName: string };
}

// How many items a profile tab shows before its "All …" link
export const RECENT_COUNT = 3;

export const DEFAULT_PROFILE_TAB: ProfileCollection = "projects";

// `value` is the ?tab= value, useProfile's collection name and the "All …" page's URL segment.
// `listHeading` is the hidden h2 of an "All …" page (the Constellation's board brings its own).
export const PROFILE_TABS: ProfileTab[] = [
  {
    value: "projects",
    label: "Projects",
    dateField: "last_edited_at",
    nouns: { one: "project", other: "projects" },
    panelTitle: "Recent projects",
    listHeading: "Projects",
    allTitlePrefix: "All projects by",
    ownerNote: "Visitors see only your public projects and lore.",
    allOwnerNote: "Visitors see only your public projects.",
    ownerEmpty: {
      title: "No projects yet",
      text: "A project is a world your lore lives in. Start one, and it stays private until you make it public.",
      action: { to: "/projects/create", label: "Create a project" },
    },
    visitorEmpty: { title: "No public projects yet", textAfterName: "hasn't shared a project yet." },
  },
  {
    value: "lore",
    label: "Lore",
    dateField: "created_at",
    nouns: { one: "lore entry", other: "lore entries" },
    panelTitle: "Recent lore",
    listHeading: "Lore entries",
    allTitlePrefix: "All lore by",
    ownerNote: "Visitors see only your public projects and lore.",
    allOwnerNote: "Visitors see only your public lore.",
    ownerEmpty: {
      title: "No lore yet",
      text: "Open one of your projects and write its first entry. New entries stay private until you make them public.",
      action: { to: "/projects", label: "Go to your projects" },
    },
    visitorEmpty: { title: "No public lore yet", textAfterName: "hasn't shared any lore yet." },
  },
  {
    value: "constellation",
    label: "Constellation",
    dateField: "saved_at",
    nouns: { one: "saved entry", other: "saved entries" },
    panelTitle: "Recently saved",
    allTitlePrefix: "All lore saved by",
    ownerNote: "Everyone can see the entries you save to your Constellation.",
    allOwnerNote: "Everyone can see your Constellation.",
    ownerEmpty: {
      title: "Your Constellation is empty",
      text: "Save public lore you love from the catalog and it is pinned here, where everyone can see it.",
      action: { to: "/lore", label: "Explore the catalog" },
    },
    visitorEmpty: { title: "Nothing saved yet", textAfterName: "hasn't saved any lore to their Constellation yet." },
  },
  {
    value: "appreciated",
    label: "Appreciated",
    dateField: "appreciated_at",
    nouns: { one: "appreciated entry", other: "appreciated entries" },
    panelTitle: "Recently appreciated",
    listHeading: "Appreciated entries",
    allTitlePrefix: "All lore appreciated by",
    // "public": lore that is no longer public stays in the owner's list but is hidden from visitors
    ownerNote: "Everyone can see the public lore you appreciate.",
    allOwnerNote: "Visitors see only the public lore in this list.",
    ownerEmpty: {
      title: "No appreciated lore yet",
      text: "Lore you appreciate is listed here, for everyone to see.",
      action: { to: "/lore", label: "Explore the catalog" },
    },
    visitorEmpty: { title: "Nothing appreciated yet", textAfterName: "hasn't appreciated any lore yet." },
  },
];
