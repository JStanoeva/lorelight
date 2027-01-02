export type SampleEntryId = "sky-whales" | "lantern-night" | "lost-things" | "mira-finch" | "moon-lilies";

interface SampleLink {
  label: string;
  opens: SampleEntryId;
}

export interface SampleEntry {
  id: SampleEntryId;
  category: string;
  name: string;
  text: (string | SampleLink)[];
  // The entry with a link of its own below the text
  related: SampleEntryId;
}

export const SAMPLE_PROJECT = "The Lantern Vale";

// Made up for this page: nobody's own lore
export const SAMPLE_ENTRIES: SampleEntry[] = [
  {
    id: "sky-whales",
    category: "fauna",
    name: "Sky whales",
    text: [
      "A young sky whale can lose its voice in a thunderstorm. On ",
      { label: "Lantern Night", opens: "lantern-night" },
      ", the people of the valley hang lights in their windows to guide the silent ones down.",
    ],
    related: "lost-things",
  },
  {
    id: "moon-lilies",
    category: "flora",
    name: "Moon lilies",
    text: [
      "A moon lily blooms only when it hears a familiar voice. On ",
      { label: "Lantern Night", opens: "lantern-night" },
      " a hundred little boats drift out onto the lake, each carrying a singer.",
    ],
    related: "sky-whales",
  },
  {
    id: "lantern-night",
    category: "culture",
    name: "Lantern Night",
    text: [
      "Once a year, the village puts out every light. The first lantern to glow is always the one at ",
      { label: "the House of Lost Things", opens: "lost-things" },
      ". Nobody has ever seen it lit.",
    ],
    related: "mira-finch",
  },
  {
    id: "lost-things",
    category: "location",
    name: "The House of Lost Things",
    text: [
      "Every morning, ",
      { label: "Mira Finch", opens: "mira-finch" },
      " finds something new on the step. A glove, a wedding ring, a letter to a town that sank beneath the lake. This morning it was a sound.",
    ],
    related: "moon-lilies",
  },
  {
    id: "mira-finch",
    category: "character",
    name: "Mira Finch",
    text: [
      "Mira keeps the sound in a blue glass bottle. At night, when she holds it to her ear, she can hear a young ",
      { label: "sky whale", opens: "sky-whales" },
      " calling for its mother.",
    ],
    related: "lost-things",
  },
];

export const SAMPLE_FOLDERS: { name: string; entries: SampleEntryId[] }[] = [
  { name: "By the lake", entries: ["sky-whales", "moon-lilies"] },
  { name: "In the village", entries: ["lantern-night", "lost-things", "mira-finch"] },
];

export function getSampleEntry(id: SampleEntryId) {
  return SAMPLE_ENTRIES.find((entry) => entry.id === id) ?? SAMPLE_ENTRIES[0];
}
