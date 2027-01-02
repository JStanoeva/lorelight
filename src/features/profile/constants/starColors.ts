export interface StarColor {
  value: string;
  label: string;
  // The ring and the star of a profile (index.css)
  color: string;
  // The light in a portrait without a picture, which is dark in both themes
  tint: string;
}

// The same values as the profiles_star_color_valid check constraint (migration 009)
export const STAR_COLORS: StarColor[] = [
  { value: "violet", label: "Violet", color: "var(--color-star-violet)", tint: "#d3a3ec" },
  { value: "gold", label: "Gold", color: "var(--color-star-gold)", tint: "#e8c170" },
  { value: "teal", label: "Teal", color: "var(--color-star-teal)", tint: "#5eead4" },
  { value: "rose", label: "Rose", color: "var(--color-star-rose)", tint: "#fda4af" },
  { value: "blue", label: "Blue", color: "var(--color-star-blue)", tint: "#93c5fd" },
  { value: "silver", label: "Silver", color: "var(--color-star-silver)", tint: "#cbd5e1" },
  { value: "black", label: "Black", color: "var(--color-star-black)", tint: "#3a3458" },
  { value: "white", label: "White", color: "var(--color-star-white)", tint: "#f6f3ff" },
];

// The database default
export const DEFAULT_STAR_COLOR = "gold";
