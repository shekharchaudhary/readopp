import { artworkTemplate } from "./artwork";

export const bentoGridTemplate = artworkTemplate({
  id: "bento-grid", name: "Bento Board", category: "Modern",
  tagline: "Modular panels with a vivid headline and a dedicated space for artwork.",
  audience: "Product teams, designers and launch writers.",
  preview: { background: "#F7F8F3", foreground: "#15251F", accent: "#C1EC8C",
    sampleHeading: "Everything in its tile.", fontFamily: "Arial, sans-serif" },
});
