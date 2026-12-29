// The ways to look at a project's lore. Choosing one changes nothing in the project.
export const ENTRY_ORDERS = [
  { value: "created", label: "Date created" },
  { value: "name", label: "By name" },
  { value: "category", label: "By category" },
  { value: "manual", label: "Manual" },
] as const;

export type EntryOrder = (typeof ENTRY_ORDERS)[number]["value"];
