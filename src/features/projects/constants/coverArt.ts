import type { IconName } from "../../../shared/constants/icons.ts";

export interface CoverArt {
  value: string;
  label: string;
  description: string;
  // The bookmark on a project's card
  ribbon: string;
  icon: IconName;
}

// The values are file names in public/covers. A new drawing needs its three files and a line here.
export const GENRE_COVERS: CoverArt[] = [
  {
    value: "genre-fantasy",
    label: "Fantasy",
    description: "A winged dragon crossing the setting sun above a fortress",
    ribbon: "#722737",
    icon: "flare",
  },
  {
    value: "genre-science-fiction",
    label: "Science Fiction",
    description: "Three silver ships leaving a city beneath a ringed planet",
    ribbon: "#21405e",
    icon: "planet",
  },
  {
    value: "genre-romantasy",
    label: "Romantasy",
    description: "Two lovers holding a star beneath a crescent moon and a gate of roses",
    ribbon: "#692d57",
    icon: "moon",
  },
  {
    value: "genre-urban-fantasy",
    label: "Urban Fantasy",
    description: "A stag in a sunlit forest beyond a glowing arch on a city street",
    ribbon: "#3c3476",
    icon: "starFive",
  },
  {
    value: "genre-contemporary",
    label: "Contemporary",
    description: "A tabby watching the city beside coffee, headphones and books",
    ribbon: "#86462f",
    icon: "sun",
  },
  {
    value: "genre-horror",
    label: "Horror",
    description: "A figure in the only lit window of a moonlit mansion beyond a crooked gate",
    ribbon: "#244447",
    icon: "moon",
  },
  {
    value: "genre-mystery-thriller",
    label: "Mystery / Thriller",
    description: "A detective on a lamplit bridge under an umbrella near a clock tower",
    ribbon: "#462e43",
    icon: "search",
  },
  {
    value: "genre-historical-fiction",
    label: "Historical Fiction",
    description: "A steam train crossing a stone viaduct in the evening sun",
    ribbon: "#734022",
    icon: "book",
  },
  {
    value: "genre-romance",
    label: "Romance",
    description: "Two bicycles under cherry blossoms on a Paris riverbank at sunset",
    ribbon: "#8e3451",
    icon: "heart",
  },
  {
    value: "genre-dystopian",
    label: "Dystopian / Post-Apocalyptic",
    description: "A traveller with a red scarf crossing the ruins of a city",
    ribbon: "#334833",
    icon: "leaf",
  },
  {
    value: "genre-other",
    label: "Other",
    description: "Striped balloons drifting past houses on floating islands",
    ribbon: "#22596a",
    icon: "sun",
  },
  {
    value: "genre-none",
    label: "No genre",
    description: "A lantern holding a star above a lake among the pines",
    ribbon: "#40315f",
    icon: "flare",
  },
];

export const LANDSCAPE_COVERS: CoverArt[] = [
  {
    value: "abbey",
    label: "Abbey",
    description: "A spired abbey in front of a great golden moon",
    ribbon: "#4b345e",
    icon: "moon",
  },
  {
    value: "forest",
    label: "Forest",
    description: "A white stag in a sunlit forest",
    ribbon: "#254a43",
    icon: "leaf",
  },
  {
    value: "coast",
    label: "Coast",
    description: "A sailing ship passing a lighthouse on the cliffs",
    ribbon: "#263f59",
    icon: "wave",
  },
  {
    value: "orbit",
    label: "Orbit",
    description: "A ringed station circling a planet above a valley",
    ribbon: "#393054",
    icon: "planet",
  },
  {
    value: "desert",
    label: "Desert",
    description: "A caravan crossing the dunes below a domed palace",
    ribbon: "#893c2b",
    icon: "sun",
  },
  {
    value: "winter",
    label: "Winter",
    description: "A cabin with lit windows among snowy firs",
    ribbon: "#314665",
    icon: "snow",
  },
  {
    value: "harbour",
    label: "Harbour",
    description: "A lighthouse above a small harbour town at night",
    ribbon: "#2f364d",
    icon: "flare",
  },
];
