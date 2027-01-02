import type { IconName } from "../../../shared/constants/icons.ts";

export interface LoreCategory {
  value: string;
  label: string;
  icon: IconName;
  // The file name of its drawing in public/covers
  picture: string;
  starClassName: string;
  // Names of details that "Add field" suggests for it
  details: string[];
}

const HISTORY: LoreCategory = {
  value: "history",
  label: "History",
  icon: "hourglass",
  picture: "lore/history",
  starClassName: "text-category-history",
  details: ["Era", "Date", "Location", "Consequences"],
};

const FAUNA: LoreCategory = {
  value: "fauna",
  label: "Fauna",
  icon: "paw",
  picture: "lore/fauna",
  starClassName: "text-category-fauna",
  details: ["Habitat", "Diet", "Behaviour", "Lifespan"],
};

// Also what getCategory falls back to for an unknown category
export const OTHER_CATEGORY: LoreCategory = {
  value: "other",
  label: "Other",
  icon: "page",
  picture: "lore/other",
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
    starClassName: "text-category-character",
    details: ["Age", "Pronouns", "Occupation", "Home"],
  },
  {
    value: "location",
    label: "Location",
    icon: "mountain",
    picture: "lore/location",
    starClassName: "text-category-location",
    details: ["Region", "Climate", "Population", "Landmarks"],
  },
  {
    value: "faction",
    label: "Faction",
    icon: "shield",
    picture: "lore/faction",
    starClassName: "text-category-faction",
    details: ["Leader", "Headquarters", "Allies", "Rivals"],
  },
  HISTORY,
  {
    value: "religion",
    label: "Religion",
    icon: "flare",
    picture: "lore/religion",
    starClassName: "text-category-religion",
    details: ["Deities", "Sacred sites", "Rituals", "Holy days"],
  },
  {
    value: "politics",
    label: "Politics",
    icon: "book",
    picture: "lore/politics",
    starClassName: "text-category-politics",
    details: ["Government", "Ruler", "Capital", "Laws"],
  },
  {
    value: "culture",
    label: "Culture",
    icon: "lyre",
    picture: "lore/culture",
    starClassName: "text-category-culture",
    details: ["Language", "Festivals", "Food", "Traditions"],
  },
  {
    value: "technology",
    label: "Technology",
    icon: "planet",
    picture: "lore/technology",
    starClassName: "text-category-technology",
    details: ["Inventor", "Purpose", "Power source", "Limitations"],
  },
  {
    value: "artifact",
    label: "Artifact",
    icon: "gem",
    picture: "lore/artifact",
    starClassName: "text-category-artifact",
    details: ["Origin", "Maker", "Owner", "Properties"],
  },
  {
    value: "flora",
    label: "Flora",
    icon: "leaf",
    picture: "lore/flora",
    starClassName: "text-category-flora",
    details: ["Habitat", "Season", "Uses", "Toxicity"],
  },
  FAUNA,
  {
    value: "economy",
    label: "Economy",
    icon: "coins",
    picture: "lore/economy",
    starClassName: "text-category-economy",
    details: ["Currency", "Exports", "Imports", "Trade routes"],
  },
  {
    value: "magic",
    label: "Magic",
    icon: "wand",
    picture: "lore/magic",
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
