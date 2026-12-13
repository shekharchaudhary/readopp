import { z } from "zod";
import { diagramFor, DIAGRAM_PALETTES, type DiagramPalette } from "./diagramPalettes";
import type { Explainer, RenderedPanel, TemplateId } from "./schemas";

export const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i, "Enter a six-digit hex color.");
export const StoryColorsSchema = z.object({
  background: z.union([hexColor, z.literal("transparent")]).optional(),
  foreground: hexColor.optional(),
  accent: hexColor.optional(),
  paletteId: z.string().refine(id => DIAGRAM_PALETTES.some(p => p.id === id)).optional(),
  stages: z.tuple([hexColor, hexColor, hexColor, hexColor]).optional(),
  focus: hexColor.optional(),
}).strict();

export type StoryColors = z.infer<typeof StoryColorsSchema>;
export type ColorDefaults = { background: string; foreground: string; accent: string };
export const DARK_PAPER = "#171A23";

export function templateDefaults(template: TemplateId, preview: ColorDefaults, brand?: string | null): ColorDefaults {
  const useBrand = ["tachyon", "swiss-poster", "adaptive-editorial", "editorial-report",
    "modern-technical", "data-story", "bold-social"].includes(template);
  return { background: preview.background, foreground: preview.foreground, accent: (useBrand && brand) || preview.accent };
}

export function hasColors(colors?: StoryColors) {
  return !!colors && Object.values(colors).some(value => value !== undefined);
}

// The story setting travels with every panel in the existing JSON document.
// This keeps reorder, deletion, regeneration and cached stories independent
// of a particular panel id. A different diagram palette owns its own fills.
export function storyColors(explainer: Pick<Explainer, "panels" | "template">, template = explainer.template): StoryColors | undefined {
  const colors = explainer.panels[0]?.storyColors;
  if (!colors || !colors.paletteId || colors.paletteId === diagramFor(template)?.palette.id) return colors;
  const { background, foreground, accent } = colors;
  const shared = { background, foreground, accent };
  return hasColors(shared) ? shared : undefined;
}

export function setPanelColors(panels: RenderedPanel[], colors?: StoryColors | null) {
  return panels.map(panel => ({ ...panel, storyColors: colors && hasColors(colors) ? colors : undefined }));
}

function channels(hex: string) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}

export function mixColors(a: string, b: string, weight: number) {
  const end = channels(b);
  return "#" + channels(a).map((start, i) =>
    Math.round(start + (end[i] - start) * weight).toString(16).padStart(2, "0")
  ).join("").toUpperCase();
}

// Editorial layouts use three color roles. Tint the paper and shade the type
// from the same palette as the diagram, keeping Neon backgrounds clear.
export function paletteTheme(palette: DiagramPalette): ColorDefaults {
  return {
    background: palette.family === "Neon" ? "transparent" : mixColors("#FFFFFF", palette.stages[0], .25),
    foreground: mixColors(palette.ink, "#11131A", .62),
    accent: palette.ink,
  };
}

function luminance(hex: string) {
  const [r, g, b] = channels(hex).map(value => {
    const n = value / 255;
    return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}

export function contrastRatio(a: string, b: string) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}

export function readableInk(paper: string, preferred?: string) {
  if (preferred && contrastRatio(preferred, paper) >= 4.5) return preferred;
  return luminance(paper) > .179 ? "#000000" : "#FFFFFF";
}

export function resolveColors(base: ColorDefaults, colors?: StoryColors, panelAccent?: string) {
  const background = colors?.background ?? base.background;
  const paper = background === "transparent" ? "#FFFFFF" : background;
  const foreground = colors?.foreground ?? (colors?.background
    ? readableInk(paper, base.foreground)
    : base.foreground);
  const accent = panelAccent ?? colors?.accent ?? base.accent;
  const onAccent = readableInk(accent, foreground);
  const muted = mixColors(paper, foreground, .72);
  // Keep the user's exact accent on graphics. On small type only, move
  // low-contrast accents toward the highest contrast ink for this paper.
  let accentText = accent;
  const target = readableInk(paper);
  for (let i = 1; i <= 10 && contrastRatio(accentText, paper) < 4.5; i++) {
    accentText = mixColors(accent, target, i / 10);
  }
  return {
    background, paper, foreground, accent, onAccent, accentText,
    muted: contrastRatio(muted, paper) >= 4.5 ? muted : foreground,
    rule: mixColors(paper, foreground, .2),
    surface: mixColors(paper, foreground, .055),
  };
}

// Rotate around the neutral axis of the RGB cube. At 180 degrees each
// channel is reflected between the lightest and darkest channel (hue complement).
export function designSuggestions(seed: string, paletteId?: string) {
  const [r, g, b] = channels(seed);
  const light = Math.max(r, g, b), dark = Math.min(r, g, b);
  const hex = (rgb: number[]) => "#" + rgb.map(v => v.toString(16).padStart(2, "0")).join("").toUpperCase();
  const complement = light - dark < 18 ? "#5474CB" : hex([r, g, b].map(v => light + dark - v));
  const choices = [
    { name: "Light", background: mixColors("#FFFFFF", complement, .11), accent: seed },
    { name: "Contrast", background: mixColors("#FFFFFF", seed, .15), accent: complement },
    { name: "Night", background: mixColors("#101222", seed, .13), accent: mixColors(complement, "#FFFFFF", .46) },
  ];
  return choices.map(({ name, background, accent }) => {
    const ink = name === "Night" ? "#FAFBFF" : "#141728";
    const foreground = readableInk(background, mixColors(ink, accent, .13));
    const visible = contrastRatio(background, accent) < 2 ? mixColors(accent, foreground, .52) : accent;
    const colors: StoryColors & ColorDefaults = { background, foreground, accent: visible };
    if (paletteId) {
      colors.paletteId = paletteId;
      const fills = light - dark < 18
        ? ["#639BC0", "#BA8DAE", "#63BBA0", "#E5A854"]
        : [seed, hex([g, b, r]), complement, hex([b, r, g])];
      colors.stages = fills.map(
        color => mixColors(color, "#FFFFFF", .42)
      ) as NonNullable<StoryColors["stages"]>;
      colors.focus = visible;
    }
    return { name, colors };
  });
}
