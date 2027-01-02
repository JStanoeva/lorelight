export type ProfileCollection = "projects" | "lore" | "constellation" | "appreciated";

export type DateField = "created_at" | "updated_at" | "last_edited_at" | "saved_at" | "appreciated_at";

export interface ProfileTab {
  // Also the collection's name in useProfile and the last part of its address
  value: ProfileCollection;
  label: string;
  dateField: DateField;
  ownerNote: string;
  ownerEmpty: { title: string; text: string; action: { to: string; label: string } };
  visitorEmpty: { title: string; textAfterName: string };
}

export const DEFAULT_PROFILE_TAB: ProfileCollection = "projects";

export const PROFILE_TABS: ProfileTab[] = [
  {
    value: "projects",
    label: "Projects",
    dateField: "last_edited_at",
    ownerNote: "Visitors see only public projects.",
    ownerEmpty: {
      title: "No projects yet",
      text: "A project is a world your lore lives in. It stays private until you make it public.",
      action: { to: "/projects/create", label: "Create a project" },
    },
    visitorEmpty: { title: "No public projects yet", textAfterName: "hasn't shared a project yet." },
  },
  {
    value: "lore",
    label: "Lore",
    dateField: "created_at",
    ownerNote: "Visitors see only public entries.",
    ownerEmpty: {
      title: "No lore yet",
      text: "Open one of your projects and write its first entry. It stays private until you make it public.",
      action: { to: "/projects", label: "Go to your projects" },
    },
    visitorEmpty: { title: "No public lore yet", textAfterName: "hasn't shared any lore yet." },
  },
  {
    value: "constellation",
    label: "Constellation",
    dateField: "saved_at",
    ownerNote: "Visitors can see this collection.",
    ownerEmpty: {
      title: "Your constellation is empty",
      text: "Save public lore you love from the catalogue, and everyone can find it here.",
      action: { to: "/lore", label: "Explore the catalogue" },
    },
    visitorEmpty: { title: "Nothing saved yet", textAfterName: "hasn't saved any lore yet." },
  },
  {
    value: "appreciated",
    label: "Appreciated",
    dateField: "appreciated_at",
    // Lore that isn't public any more stays in the owner's own list
    ownerNote: "Visitors see only public entries.",
    ownerEmpty: {
      title: "No appreciated lore yet",
      text: "Lore you appreciate is listed here, for everyone to see.",
      action: { to: "/lore", label: "Explore the catalogue" },
    },
    visitorEmpty: { title: "Nothing appreciated yet", textAfterName: "hasn't appreciated any lore yet." },
  },
];
