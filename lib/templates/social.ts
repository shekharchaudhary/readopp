import { inset } from "./diagramDrawing";
import { number, publication, type Page } from "./publication";

// Each design keeps its own type hierarchy on dense panels. Move the list
// alongside the intro in landscape, and below it for the two feed formats.
function content(p: Page, top: number, bottom: number, edge: number, right: number, editorial: boolean) {
  const { copy, wide, tall, theme: c } = p;
  const width = p.w - edge - right;
  const height = bottom - top;
  const count = copy.items.length;
  const split = wide && count > 0;
  const introWidth = split ? width * .44 : width;
  const introHeight = split || !count ? height : height * (count > 4 ? .36 : .47);
  const titleHeight = !copy.body ? introHeight : introHeight * (copy.body.length > 175 ? .47 : .59);
  const center = editorial && !wide;
  const align = center ? "center" : "left";
  p.write(copy.heading, edge, top, introWidth, titleHeight, tall ? 132 : 110,
    { family: editorial ? 4 : 2, bold: true, align });
  if (copy.body) {
    const margin = center ? 32 : 0;
    p.write(copy.body, edge + margin, top + titleHeight + 6, introWidth - 2 * margin,
      introHeight - titleHeight - 6, tall ? 52 : 41, { color: c.muted, align });
  }
  if (!count) return;
  const offset = split ? introWidth + 42 : 0;
  const y = top + (split ? 0 : introHeight + 24);
  const cols = count > (tall ? 5 : 3) ? 2 : 1;
  p.grid({ x: edge + offset, y, w: width - offset, h: bottom - y }, cols, 10, (item, i, b) => {
    const narrow = b.h < 92 || b.w < 350;
    const pad = narrow ? 6 : 15;
    if (editorial) {
      p.block(b.x, b.y, b.w, 2, c.rule);
      const label = narrow ? 36 : 56;
      p.write(number(i + 1), b.x, b.y, label, b.h, narrow ? 18 : 30, { color: c.accentText, family: 3 });
      p.pair(item, { ...b, x: b.x + label, w: b.w - label }, {}, { color: c.muted }, 42);
    } else {
      p.block(b.x, b.y, b.w, b.h, c.surface, pad);
      p.block(b.x, b.y + pad, 5, b.h - 2 * pad, c.accent, 2);
      p.pair(item, inset(b, pad + 8, pad * .45), { color: c.accentText }, {}, 48);
    }
  });
}

export const instagramCarousel = publication({
  id: "instagram-carousel", name: "Instagram Carousel", category: "Social",
  tagline: "Square slides with a serif headline, a floral stamp and swipe cues.",
  audience: "Instagram guides, essays and reading lists.",
  preview: { background: "#FFF0E3", foreground: "#421638", accent: "#D52C64",
    sampleHeading: "A closer look at the everyday", fontFamily: "Georgia, serif" },
}, p => {
  const { w, h, wide, tall, theme: c, copy } = p;
  const edge = wide ? 44 : 68;
  const cy = tall ? 195 : wide ? 55 : 92;
  const size = wide ? 19 : 28;
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    p.circle(edge + 38 + size * Math.cos(angle), cy + size * Math.sin(angle), size, c.accent);
  }
  p.circle(edge + 38, cy, size, c.foreground);
  p.write(copy.kicker, edge + 100, cy - 28, w - 2 * edge - 296, 56, 31, { family: 4, bold: true });
  p.block(w - edge - 166, cy - 27, 166, 54, c.accent, 27);
  p.write(copy.folio, w - edge - 166, cy - 27, 166, 54, 23, { color: c.onAccent, align: "center", family: 3 });
  const end = h - (tall ? 350 : wide ? 82 : 136);
  content(p, cy + size * 2 + 12, end - 18, edge, edge, true);
  p.block(edge, end, w - 2 * edge, 2, c.rule);
  const mid = end + (wide ? 39 : 64);
  p.write("Readopp", edge, mid - 25, 184, 50, 36, { family: 4, bold: true });
  p.write(copy.source, edge + 200, mid - 25, w - 2 * edge - 364, 50, 23, { color: c.muted, align: "center" });
  const x = w - edge - 126;
  if (copy.progress < 1) {
    p.path([[x, mid], [w - edge - 8, mid]], c.accentText, 5, false);
    p.path([[x + 93, mid - 23], [x + 118, mid], [x + 93, mid + 23]], c.accentText, 5, false);
  } else p.circle(x + 98, mid, 25, c.accent);
}, { adaptive: false });

export const tiktokStory = publication({
  id: "tiktok-story", name: "TikTok Story", category: "Social",
  tagline: "Vertical slides with bold type, a sound wave and room for captions.",
  audience: "TikTok photo posts and short video explainers.",
  preview: { background: "#101022", foreground: "#FAF8FF", accent: "#59F3D2",
    sampleHeading: "What happens in a split second?", fontFamily: "Arial, sans-serif" },
}, p => {
  const { w, h, wide, tall, theme: c, copy } = p;
  // Keep the right-hand controls and the video's caption area clear.
  const edge = wide ? 46 : 72;
  const right = tall ? 176 : edge;
  const width = w - edge - right;
  const y = tall ? 212 : wide ? 54 : 96;
  const end = h - (tall ? 438 : wide ? 80 : 126);
  const pulse = [16, 44, 74, 32, 54, 24, 12];
  pulse.forEach((height, i) => p.block(edge + i * 18, y - height / 2, 11, height, c.accent, 6));
  p.write("Readopp", edge + 146, y - 30, 220, 60, 39, { bold: true });
  p.write(copy.folio, edge + 380, y - 30, width - 380, 60, 26, { align: "right", family: 3, color: c.accentText });
  const tag = y + (tall ? 102 : 53);
  const tagWidth = Math.min(width, Math.max(190, 50 + copy.kicker.length * 19));
  p.block(edge, tag, tagWidth, 52, c.accent, 8);
  p.write(copy.kicker, edge + 16, tag, tagWidth - 32, 52, 27, { color: c.onAccent, bold: true, align: "center" });
  content(p, tag + 69, end - 20, edge, right, false);
  p.block(edge, end, width, 9, c.rule, 4);
  p.block(edge, end, width * copy.progress, 9, c.accent, 4);
  p.write(copy.source, edge, end + 13, width, 50, 22, { family: 3, color: c.muted });
}, { adaptive: false });
