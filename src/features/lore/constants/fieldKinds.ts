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
  { type: "quote", label: "Quote", icon: "quote" },
  { type: "highlight", label: "Highlight", icon: "flare" },
  { type: "spoiler", label: "Spoiler", icon: "spoiler" },
  { type: "divider", label: "Divider", icon: "divider" },
  { type: "tags", label: "Tags", icon: "tag" },
];
