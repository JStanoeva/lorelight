import type { IconName } from "../../../shared/constants/icons.ts";

export interface LoreCategory {
  value: string;
  label: string;
  icon: IconName;
  // The file name of its drawing in public/covers
  picture: string;
  badgeClassName: string;
  starClassName: string;
  // Names of details that "Add field" suggests for it
  details: string[];
}

const HISTORY: LoreCategory = {
  value: "history",
  label: "History",
  icon: "hourglass",
  picture: "lore/history",
  badgeClassName: "bg-category-history/10 text-category-history ring-category-history/30",
  starClassName: "text-category-history",
  details: ["Era", "Date", "Location", "Consequences"],
};

const FAUNA: LoreCategory = {
  value: "fauna",
  label: "Fauna",
  icon: "paw",
  picture: "lore/fauna",
  badgeClassName: "bg-category-fauna/10 text-category-fauna ring-category-fauna/30",
  starClassName: "text-category-fauna",
  details: ["Habitat", "Diet", "Behaviour", "Lifespan"],
};

// Also what getCategory falls back to for an unknown category
export const OTHER_CATEGORY: LoreCategory = {
  value: "other",
  label: "Other",
  icon: "page",
  picture: "lore/other",
  badgeClassName: "bg-category-other/10 text-category-other ring-category-other/30",
  starClassName: "text-category-other",
  details: ["Also known as", "Origin", "Related places", "Significance"],
};

// The ones a writer can choose. Class names are written out in full so Tailwind's scanner can
// find them; the colours are in index.css.
export const LORE_CATEGORIES: LoreCategory[] = [
  {
    value: "character",
    label: "Character",
    icon: "person",
    picture: "lore/character",
    badgeClassName: "bg-category-character/10 text-category-character ring-category-character/30",
    starClassName: "text-category-character",
    details: ["Age", "Pronouns", "Occupation", "Home"],
  },
  {
    value: "location",
    label: "Location",
    icon: "mountain",
    picture: "lore/location",
    badgeClassName: "bg-category-location/10 text-category-location ring-category-location/30",
    starClassName: "text-category-location",
    details: ["Region", "Climate", "Population", "Landmarks"],
  },
  {
    value: "faction",
    label: "Faction",
    icon: "shield",
    picture: "lore/faction",
    badgeClassName: "bg-category-faction/10 text-category-faction ring-category-faction/30",
    starClassName: "text-category-faction",
    details: ["Leader", "Headquarters", "Allies", "Rivals"],
  },
  HISTORY,
  {
    value: "religion",
    label: "Religion",
    icon: "flare",
    picture: "lore/religion",
    badgeClassName: "bg-category-religion/10 text-category-religion ring-category-religion/30",
    starClassName: "text-category-religion",
    details: ["Deities", "Sacred sites", "Rituals", "Holy days"],
  },
  {
    value: "politics",
    label: "Politics",
    icon: "book",
    picture: "lore/politics",
    badgeClassName: "bg-category-politics/10 text-category-politics ring-category-politics/30",
    starClassName: "text-category-politics",
    details: ["Government", "Ruler", "Capital", "Laws"],
  },
  {
    value: "culture",
    label: "Culture",
    icon: "lyre",
    picture: "lore/culture",
    badgeClassName: "bg-category-culture/10 text-category-culture ring-category-culture/30",
    starClassName: "text-category-culture",
    details: ["Language", "Festivals", "Food", "Traditions"],
  },
  {
    value: "technology",
    label: "Technology",
    icon: "planet",
    picture: "lore/technology",
    badgeClassName: "bg-category-technology/10 text-category-technology ring-category-technology/30",
    starClassName: "text-category-technology",
    details: ["Inventor", "Purpose", "Power source", "Limitations"],
  },
  {
    value: "artifact",
    label: "Artifact",
    icon: "gem",
    picture: "lore/artifact",
    badgeClassName: "bg-category-artifact/10 text-category-artifact ring-category-artifact/30",
    starClassName: "text-category-artifact",
    details: ["Origin", "Maker", "Owner", "Properties"],
  },
  {
    value: "flora",
    label: "Flora",
    icon: "leaf",
    picture: "lore/flora",
    badgeClassName: "bg-category-flora/10 text-category-flora ring-category-flora/30",
    starClassName: "text-category-flora",
    details: ["Habitat", "Season", "Uses", "Toxicity"],
  },
  FAUNA,
  {
    value: "economy",
    label: "Economy",
    icon: "coins",
    picture: "lore/economy",
    badgeClassName: "bg-category-economy/10 text-category-economy ring-category-economy/30",
    starClassName: "text-category-economy",
    details: ["Currency", "Exports", "Imports", "Trade routes"],
  },
  {
    value: "magic",
    label: "Magic",
    icon: "wand",
    picture: "lore/magic",
    badgeClassName: "bg-category-magic/10 text-category-magic ring-category-magic/30",
    starClassName: "text-category-magic",
    details: ["Source", "Cost", "Limits", "Practitioners"],
  },
  OTHER_CATEGORY,
];

// Entries saved under a name from before keep it until their writer picks another
export const ALL_CATEGORIES: LoreCategory[] = [
  ...LORE_CATEGORIES,
  { ...FAUNA, value: "creature", label: "Creature" },
  { ...HISTORY, value: "event", label: "Event" },
];
