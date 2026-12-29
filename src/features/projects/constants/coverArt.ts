export interface CoverArt {
  value: string;
  label: string;
  description: string;
}

// The values are file names in public/covers. A new drawing needs its three files and a line here.
export const GENRE_COVERS: CoverArt[] = [
  {
    value: "genre-fantasy",
    label: "Fantasy",
    description: "A winged dragon crossing the setting sun above a fortress",
  },
  {
    value: "genre-science-fiction",
    label: "Science Fiction",
    description: "Three silver ships leaving a city beneath a ringed planet",
  },
  {
    value: "genre-romantasy",
    label: "Romantasy",
    description: "Two lovers holding a star beneath a crescent moon and a gate of roses",
  },
  {
    value: "genre-urban-fantasy",
    label: "Urban Fantasy",
    description: "A stag in a sunlit forest beyond a glowing arch on a city street",
  },
  {
    value: "genre-contemporary",
    label: "Contemporary",
    description: "A tabby watching the city beside coffee, headphones and books",
  },
  {
    value: "genre-horror",
    label: "Horror",
    description: "A figure in the only lit window of a moonlit mansion beyond a crooked gate",
  },
  {
    value: "genre-mystery-thriller",
    label: "Mystery / Thriller",
    description: "A detective on a lamplit bridge under an umbrella near a clock tower",
  },
  {
    value: "genre-historical-fiction",
    label: "Historical Fiction",
    description: "A steam train crossing a stone viaduct in the evening sun",
  },
  {
    value: "genre-romance",
    label: "Romance",
    description: "Two bicycles under cherry blossoms on a Paris riverbank at sunset",
  },
  {
    value: "genre-dystopian",
    label: "Dystopian / Post-Apocalyptic",
    description: "A traveller with a red scarf crossing the ruins of a city",
  },
  {
    value: "genre-other",
    label: "Other",
    description: "Striped balloons drifting past houses on floating islands",
  },
  {
    value: "genre-none",
    label: "No genre",
    description: "A lantern holding a star above a lake among the pines",
  },
];

export const LANDSCAPE_COVERS: CoverArt[] = [
  { value: "abbey", label: "Abbey", description: "A spired abbey in front of a great golden moon" },
  { value: "forest", label: "Forest", description: "A white stag in a sunlit forest" },
  { value: "coast", label: "Coast", description: "A sailing ship passing a lighthouse on the cliffs" },
  { value: "orbit", label: "Orbit", description: "A ringed station circling a planet above a valley" },
  { value: "desert", label: "Desert", description: "A caravan crossing the dunes below a domed palace" },
  { value: "winter", label: "Winter", description: "A cabin with lit windows among snowy firs" },
  { value: "harbour", label: "Harbour", description: "A lighthouse above a small harbour town at night" },
];
