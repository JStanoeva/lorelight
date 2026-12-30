import type { IconName } from "../../../shared/constants/icons.ts";

interface FieldKind {
  type: string;
  label: string;
  icon: IconName;
}

// What "Add field" offers, in the order of the design
export const FIELD_KINDS: FieldKind[] = [
  { type: "text", label: "Text", icon: "text" },
  { type: "image", label: "Image", icon: "photo" },
  { type: "detail", label: "Detail", icon: "detail" },
  { type: "link", label: "Link to entry", icon: "link" },
  { type: "number", label: "Number", icon: "number" },
  { type: "date", label: "Date", icon: "calendar" },
  { type: "quote", label: "Quote", icon: "quote" },
  { type: "table", label: "Table", icon: "table" },
  { type: "highlight", label: "Highlight", icon: "flare" },
  { type: "spoiler", label: "Spoiler", icon: "spoiler" },
  { type: "divider", label: "Divider", icon: "divider" },
  { type: "tags", label: "Tags", icon: "tag" },
];

// Which kinds have a colour, and what it's for
export const TONE_LABELS: Record<string, string> = {
  highlight: "Colour",
  spoiler: "Spoiler title colour",
  quote: "Quote border colour",
  divider: "Colour",
};
export const WITH_SYMBOL = ["highlight", "divider"];
// Several lines with the toolbar above selected words, and with a spacing of their own
export const WITH_RICH_TEXT = ["text", "highlight", "spoiler"];
export const WITH_TEXT_ALIGN = [...WITH_RICH_TEXT, "quote", "detail", "number", "date"];
