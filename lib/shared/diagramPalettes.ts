export const PALETTE_FAMILIES = ["Vivid", "Cool", "Warm", "Soft", "Olive", "Neon"] as const;

/** Four stage fills, a highlight and an annotation color for the chosen paper. */
export const DIAGRAM_PALETTES = [
  { id: "classic", family: "Vivid", name: "Notebook", stages: ["#D6D6D6", "#CBAAF5", "#91F881", "#58C2FF"], focus: "#FF795F", ink: "#B4250D" },
  { id: "lagoon", family: "Cool", name: "Lagoon", stages: ["#8EDDD2", "#66C1F5", "#A0BBFF", "#60E1B5"], focus: "#FFD267", ink: "#14677B" },
  { id: "citrus", family: "Warm", name: "Citrus", stages: ["#FFE066", "#FDB562", "#FF9880", "#C4E86C"], focus: "#9BE3CB", ink: "#896000" },
  { id: "orchid", family: "Soft", name: "Orchid", stages: ["#CCB5FC", "#F39ED8", "#FABBC6", "#A99BF7"], focus: "#FFE098", ink: "#833978" },
  { id: "grove", family: "Cool", name: "Grove", stages: ["#BAD783", "#80CDB1", "#D6E9A3", "#66CEC9"], focus: "#FFB177", ink: "#266343" },
  { id: "dusk", family: "Soft", name: "Dusk", stages: ["#9DA6F6", "#BD9FE8", "#F3A4B2", "#FFC084"], focus: "#96E1F5", ink: "#51388F" },
  { id: "clay", family: "Warm", name: "Clay", stages: ["#E5BE97", "#EF9379", "#EDC766", "#A2BFAD"], focus: "#FFAFA7", ink: "#953B2D" },
  { id: "glacier", family: "Cool", name: "Glacier", stages: ["#AEC7D9", "#91E4F2", "#80ADF9", "#AFADFC"], focus: "#79F0D8", ink: "#244C93" },
  { id: "candy", family: "Vivid", name: "Candy", stages: ["#FF98C1", "#93F0D0", "#FFE479", "#BFA0FF"], focus: "#FFAD77", ink: "#A81559" },
  { id: "solar", family: "Vivid", name: "Solar", stages: ["#FFCD54", "#A0ACF0", "#67D3EC", "#FFA067"], focus: "#E6F484", ink: "#344A94" },
  { id: "pulse", family: "Vivid", name: "Pulse", stages: ["#69F2B5", "#DBF95C", "#FF8CB8", "#63CBFF"], focus: "#FF995F", ink: "#803164" },
  { id: "prism", family: "Vivid", name: "Prism", stages: ["#FF796B", "#FFCF48", "#51C8B9", "#929CFF"], focus: "#FB99EF", ink: "#493391" },
  { id: "tide", family: "Cool", name: "Tide", stages: ["#C0E9FB", "#87CBF9", "#67A6E5", "#658FD4"], focus: "#FFB57F", ink: "#183D70" },
  { id: "mint", family: "Cool", name: "Mint", stages: ["#D3F8CA", "#9DEAB3", "#65D6AA", "#50BCBE"], focus: "#CEADFF", ink: "#16584C" },
  { id: "ember", family: "Warm", name: "Ember", stages: ["#FFE7A3", "#FFC464", "#FF9651", "#F97361"], focus: "#87DFEB", ink: "#932C1F" },
  { id: "rose", family: "Warm", name: "Rose", stages: ["#FFDECF", "#FFB8B1", "#F591A4", "#DE80A3"], focus: "#FFE37A", ink: "#87234F" },
  { id: "spice", family: "Warm", name: "Spice", stages: ["#E59A67", "#F7BB84", "#DAB356", "#B1BE7A"], focus: "#8ED2BD", ink: "#6F3922" },
  { id: "sage", family: "Soft", name: "Sage", stages: ["#CBD6AF", "#B0CCC0", "#C4DBDC", "#DAD6E4"], focus: "#F6B394", ink: "#37584A" },
  { id: "linen", family: "Soft", name: "Linen", stages: ["#E0D6C6", "#EFC9AE", "#D6B7AA", "#B5BDCB"], focus: "#EDC366", ink: "#614637" },
  { id: "haze", family: "Soft", name: "Haze", stages: ["#DFC6ED", "#BDC4E8", "#A6CEDE", "#BFDCD1"], focus: "#FFA8BB", ink: "#573F73" },
  { id: "moss", family: "Olive", name: "Moss", stages: ["#E2E6B5", "#CBD483", "#ACB958", "#8C9B4D"], focus: "#F2B556", ink: "#43511E" },
  { id: "khaki", family: "Olive", name: "Khaki", stages: ["#EAD9AC", "#D2B983", "#C2BE89", "#9C9D63"], focus: "#EB9370", ink: "#5C512B" },
  { id: "fern", family: "Olive", name: "Fern", stages: ["#B4C665", "#D2DF9A", "#A6C79B", "#78AB95"], focus: "#F8D87E", ink: "#2C5537" },
  { id: "laurel", family: "Olive", name: "Laurel", stages: ["#9DA971", "#B8C594", "#DDD8B4", "#B4BDA1"], focus: "#CCACE1", ink: "#504064" },
  { id: "zest", family: "Olive", name: "Zest", stages: ["#F4DE69", "#D8E956", "#B6CE45", "#94AA38"], focus: "#FF8967", ink: "#50591C" },
  { id: "arcade", family: "Neon", name: "Arcade", stages: ["#D460B6", "#F6D25D", "#56BEDE", "#FFFFFF"], focus: "#EEB131", ink: "#98346F" },
  { id: "fuchsia", family: "Neon", name: "Fuchsia", stages: ["#FF93CD", "#E550B7", "#C293FF", "#FF7395"], focus: "#FFDB63", ink: "#A01B6C" },
  { id: "beacon", family: "Neon", name: "Beacon", stages: ["#FFF09A", "#F6D25D", "#FFAA44", "#FF805F"], focus: "#53E3FF", ink: "#865000" },
  { id: "circuit", family: "Neon", name: "Circuit", stages: ["#87FFF1", "#36D8F4", "#66B5FF", "#A397FF"], focus: "#FC74BB", ink: "#09617E" },
  { id: "pixel", family: "Neon", name: "Pixel", stages: ["#B994FF", "#FF68B5", "#ABF359", "#67E6EB"], focus: "#FFE65D", ink: "#593996" },
] as const satisfies readonly {
  id: string;
  family: typeof PALETTE_FAMILIES[number];
  name: string;
  stages: readonly [string, string, string, string];
  focus: string;
  ink: string;
}[];

export type DiagramPalette = typeof DIAGRAM_PALETTES[number];
export function diagramPaper(palette: DiagramPalette) {
  return palette.family === "Neon" ? "transparent" : "#FFFFFF";
}
export const DIAGRAM_LAYOUTS = ["color-roadmap", "process-flow", "focus-callout"] as const;
export type DiagramLayout = typeof DIAGRAM_LAYOUTS[number];
export type ColorDiagramId = DiagramLayout | `${DiagramLayout}-${Exclude<DiagramPalette["id"], "classic">}`;

export const DIAGRAM_NAMES = {
  "color-roadmap": "Color Roadmap",
  "process-flow": "Process Flow",
  "focus-callout": "Focus Callout",
};

// Keep the original three IDs valid for saved stories.
export function diagramId(layout: DiagramLayout, palette: DiagramPalette): ColorDiagramId {
  return palette.id === "classic" ? layout : `${layout}-${palette.id}`;
}

export const DIAGRAMS = DIAGRAM_PALETTES.flatMap(palette =>
  DIAGRAM_LAYOUTS.map(layout => ({ id: diagramId(layout, palette), layout, palette }))
);
export const COLOR_DIAGRAM_IDS = DIAGRAMS.map(diagram => diagram.id);
const diagramsById = new Map<string, typeof DIAGRAMS[number]>(DIAGRAMS.map(diagram => [diagram.id, diagram]));
export function diagramFor(id?: string) {
  return id ? diagramsById.get(id) : undefined;
}
