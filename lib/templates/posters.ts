import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ART_POSTERS, POSTERS, POSTER_IDS, type Poster, type PosterId } from "../shared/socialTemplates";
import { inset, type Bounds } from "./diagramDrawing";
import { publication, type Page } from "./publication";
import type { TemplateDef } from "./types";

type Style = [paper: string, ink: string, accent: string, font: 2 | 3 | 4 | 5, tagline: string];
const styles: Record<Poster, Style> = {
  trail: ["#151516", "#FFFFFF", "#FCDA63", 2, "A training manifesto over a monochrome mountain run."],
  leap: ["#343018", "#FFF9DB", "#F7CB77", 5, "A handwritten note above a moonlit jump."],
  journal: ["#F3D59E", "#391F11", "#954A22", 5, "An ink sketch and handwritten lines on aged paper."],
  river: ["#102C2B", "#FFF4DF", "#FFAE55", 3, "A typewritten thought above a riverside terrace."],
  resolve: ["#181719", "#FFFDF8", "#FF493C", 4, "A portrait in charcoal with a red countdown."],
  tide: ["#101F44", "#FDF9DB", "#FF9354", 4, "A moonlit woodblock print with a nautical heading."],
  bloom: ["#F9F4E5", "#343E2E", "#C44638", 4, "A botanical letter framed by wildflowers."],
  city: ["#101426", "#FBF4EC", "#FF7247", 3, "Night photography with a glowing transit marker."],
  dunes: ["#F9C195", "#5D231A", "#B33E20", 2, "Sunlit dunes with a bold travel poster title."],
  summit: ["#194A85", "#FFFFFF", "#FFC58C", 2, "Alpine photography with a climbing route mark."],
  calendar: ["#141414", "#FFFFFF", "#FF4135", 4, "A split date or chapter number for turning points."],
  checklist: ["#E6F8B3", "#152F29", "#18735F", 2, "A habit tracker with hand-drawn check marks."],
  memo: ["#FFEEAC", "#30243A", "#9B65EA", 5, "A torn notebook page held in place with tape."],
  split: ["#FFF3E7", "#321D48", "#F66654", 2, "Two contrasting fields for a change in perspective."],
  chat: ["#171D30", "#F8FBFF", "#89BFFF", 2, "Two sides of a conversation in message bubbles."],
  quote: ["#4B244F", "#FFF2D7", "#FFB69D", 4, "A literary pull quote between oversized quotation marks."],
  film: ["#201C19", "#FFF1CD", "#EE823C", 3, "A film negative with sprocket holes and frame numbers."],
  vinyl: ["#FACEDE", "#251D3B", "#E93756", 2, "A vinyl sleeve with grooves and a bright center label."],
  index: ["#1643BB", "#FFFFFF", "#DEFA42", 2, "A Swiss poster with a giant issue number and grid."],
  rays: ["#FFF3DB", "#712626", "#EA673D", 4, "An illustrated sunrise beneath centered serif lettering."],
};

// Only local assets from the fixed catalog enter the exported document.
// Cache the encoded bytes so a carousel reads its artwork just once.
const assets = new Map<string, string>();
function encoded(path: string) {
  if (!assets.has(path)) assets.set(path, readFileSync(join(process.cwd(), path)).toString("base64"));
  return assets.get(path)!;
}

function handwriting() {
  const font = encoded("node_modules/@excalidraw/excalidraw/dist/prod/fonts/Excalifont/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2");
  return '@font-face{font-family:Excalifont;src:url(data:font/woff2;base64,' + font + ')}';
}

function artwork(p: Page, key: Poster) {
  const { w, h, theme, wide, copy } = p;
  if (theme.background === "transparent") return;
  const width = Math.min(1024, 1536 * w / h);
  const height = width * h / w;
  const muted = theme.background !== styles[key][0] || copy.items.length > 0 || wide;
  p.shapes.push({
    type: "image", fileId: "poster-" + key, x: 0, y: 0, w, h,
    dataURL: "data:image/webp;base64," + encoded("public/posters/" + key + ".webp"),
    opacity: muted ? .22 : key === "trail" ? .7 : 1,
    crop: { x: (1024 - width) / 2, y: (1536 - height) * (wide ? .86 : key === "river" ? .47 : key === "bloom" ? .5 : .75),
      width, height, naturalWidth: 1024, naturalHeight: 1536 },
  });
}

function drawCopy(p: Page, key: Poster, area: Bounds, center = false) {
  const { copy, theme: c, wide } = p;
  const { x, y, w, h } = area;
  const family = styles[key][3];
  const align = center ? "center" : "left";
  const n = copy.items.length;
  const side = wide && n > 0;
  const intro = !n || side ? h : h * (n > 4 ? .34 : .48);
  const width = side ? w * .44 : w;
  const title = copy.body ? intro * (copy.body.length > 135 ? .46 : .6) : intro;
  const bodyFamily = family === 5 || key === "river" ? family : 2;
  p.write(copy.heading, x, y, width, title, 126, { family, bold: family !== 5, align });
  p.write(copy.body, x, y + title, width, intro - title, 53, { family: bodyFamily, align });
  if (!n) return;
  const offset = side ? width + 32 : 0;
  const start = side ? 0 : intro + 10;
  p.grid({ x: x + offset, y: y + start, w: w - offset, h: h - start }, n > 5 || (wide && n > 3) ? 2 : 1, 10, (item, _i, b) => {
    const pad = b.h > 80 ? 12 : 4;
    const marker = key === "checklist" ? 42 : 0;
    if (marker) tick(p, b.x + 12, b.y + b.h / 2);
    else p.block(b.x, b.y, b.w, 2, c.rule);
    p.pair(item, { ...inset(b, 0, pad), x: b.x + marker, w: b.w - marker }, {}, {}, 41);
  });
}

function tick(p: Page, x: number, y: number) {
  p.path([[x - 10, y], [x, y + 10], [x + 19, y - 13]], p.theme.accent, 6, false);
}

// Split adjacent years only when they are actually part of the story.
function dateMark(p: Page, b: Bounds, fallback = false) {
  const match = /^(\d{3})(\d)\s*(?:→|to|–|-)\s*\1(\d)$/i.exec(p.copy.heading);
  const { x, y, w, h } = b;
  if (!match) {
    if (!fallback) return false;
    p.write(p.copy.number, x, y, w, h, 500, { family: 4, color: p.theme.accent, align: "center" });
    return false;
  }
  p.write(match[1], x, y, w * .72, h, 430, { family: 4, align: "right" });
  for (let i = 0; i < 2; i++) p.write(match[i + 2], x + w * .72, y + i * h / 2, w * .28, h / 2, 280,
    { family: 4, color: p.theme.accent });
  return true;
}

function poster(p: Page, key: Poster) {
  const { w, h, theme: c, copy, wide, tall } = p;
  const x = wide ? 44 : 72;
  const y = tall ? 182 : wide ? 38 : 64;
  const width = w - x - (tall ? 164 : x);
  const height = h - y - (tall ? 378 : y);
  const area = { x, y, w: width, h: height };
  const cx = x + width / 2;
  const bottom = y + height;
  const end = x + width;
  const dense = copy.items.length > 0;
  const top = (size: number) => ({ ...area, h: size });
  const below = (offset: number) => ({ ...area, y: y + offset, h: height - offset });

  if (key in ART_POSTERS) {
    artwork(p, key);
    const compact = dense || wide;
    const size = compact ? height : tall ? 630 : 355;
    const centered = ["leap", "river", "bloom", "resolve", "dunes", "journal"].includes(key);
    if (key === "resolve" && !compact && dateMark(p, top(size * .68))) {
      p.write(copy.body, x, y + size * .7, width, size * .3, 50, { family: 4, align: "center" });
      return;
    }
    let start = 0;
    if (key === "city" || key === "tide" || key === "summit") {
      if (key === "summit") p.path([[x, y + 36], [x + 27, y], [x + 54, y + 36]], c.accent, 6, false);
      else p.circle(x + 20, y + 19, 34, c.accent);
      p.write(copy.folio, x + 75, y, width - 75, 40, 26, { family: 3 });
      start = 55;
    } else if (key === "leap" || key === "bloom") {
      for (const i of [-1, 0, 1]) p.circle(cx + i * 24, y + 6, i ? 7 : 15, c.accent);
      start = 21;
    } else {
      p.block(centered ? cx - 46 : x, y, 92, 7, c.accent);
      start = 18;
    }
    const padding = !compact && key === "bloom" ? 80 : 0;
    drawCopy(p, key, { x: x + padding, w: width - padding, y: y + start, h: size - start }, centered);
    return;
  }

  switch (key) {
    case "calendar": {
      const mark = height * (dense ? .22 : .48);
      const date = !dense && dateMark(p, top(mark), true);
      if (dense) p.write(copy.folio, x, y, width, mark, 100, { family: 4, color: c.accent });
      p.block(x, y + mark, width, 2, c.foreground);
      if (date) p.write(copy.body, x, y + mark, width, height - mark, 100, { family: 4, align: "center" });
      else drawCopy(p, key, below(mark + 18), true);
      break;
    }
    case "checklist":
      for (let i = 0; i < 7; i++) {
        const left = x + i * width / 7;
        p.box({ x: left, y, w: 47, h: 47 }, "transparent", 9, c.foreground, 3);
        if (i < Math.ceil(copy.progress * 7)) tick(p, left + 21, y + 23);
      }
      drawCopy(p, key, below(78));
      break;
    case "memo":
      p.block(x + 10, y + 20, width, height - 12, c.rule);
      p.block(x, y + 10, width, height - 12, c.surface);
      for (let i = 0; i < 12; i++) p.circle(x + (i + .5) * width / 12, bottom, 25, c.paper);
      p.block(cx - 125, y - 14, 250, 56, c.accent);
      drawCopy(p, key, inset(below(53), 44, 26));
      break;
    case "chat":
    case "split": {
      const chat = key === "chat";
      const split = height * (dense ? .28 : .47);
      const margin = chat ? width * .12 : 0;
      if (chat) {
        p.block(x, y, width - margin, split, c.surface, 52);
        p.circle(x + 5, y + split - 6, 25, c.surface);
        p.block(x + margin, y + split + 22, width - margin, height - split - 22, c.accent, 52);
        p.circle(end - 6, bottom - 8, 25, c.accent);
      } else p.block(0, 0, w, y + split, c.accent);
      p.write(copy.heading, x + 32, y + 12, width - margin - 64, split - 24, 124,
        { bold: true, color: chat ? c.foreground : c.onAccent });
      const text = chat ? c.onAccent : c.foreground;
      const b = inset(below(split + 22), 33, 14);
      const intro = dense ? copy.body ? b.h * .3 : 0 : b.h;
      p.write(copy.body, b.x + margin, b.y, b.w - margin, intro, 72, { color: text });
      p.grid({ x: b.x + margin, y: b.y + intro, w: b.w - margin, h: b.h - intro },
        copy.items.length > 4 ? 2 : 1, 8, (item, i, cell) => p.pair(item, cell, { color: text }, { color: text }, 42));
      break;
    }
    case "quote":
      p.write("“", x, y, 200, 112, 184, { family: 4, color: c.accent, bold: true });
      p.write("”", end - 200, bottom - 80, 200, 112, 184, { family: 4, color: c.accent, align: "right", bold: true });
      drawCopy(p, key, inset(area, 0, 80), true);
      break;
    case "film":
      for (let i = 0; i < 16; i++) for (const left of [16, w - 43]) {
        p.block(left, (i + .25) * h / 16, 27, h / 32, c.foreground, 6);
      }
      p.block(x, y, width, 3, c.accent);
      p.write(copy.folio, x, bottom - 52, width, 52, 31, { color: c.accentText, family: 3 });
      drawCopy(p, key, inset(area, 22, 62));
      break;
    case "vinyl": {
      const d = Math.min(height * (dense ? .26 : .43), width * .67);
      const mid = y + d / 2;
      p.circle(cx, mid, d, c.foreground);
      for (let i = 0; i < 5; i++) {
        const size = d * (.91 - i * .1);
        p.circle(cx, mid, size, c.muted);
        p.circle(cx, mid, size - 3, c.foreground);
      }
      p.circle(cx, mid, d * .42, c.accent);
      p.circle(cx, mid, d * .058, c.paper);
      drawCopy(p, key, below(d + 10), true);
      break;
    }
    case "index": {
      const n = height * (dense ? .23 : .4);
      p.write(copy.number, x, y, width * .6, n, 400, { bold: true, color: c.accent });
      p.write(copy.kicker, cx + 36, y, width / 2 - 36, n, 38, { family: 3, align: "right" });
      p.block(x, y + n, width, 7, c.foreground);
      drawCopy(p, key, below(n + 15));
      break;
    }
    case "rays": {
      const radius = Math.min(width * .4, height * (dense ? .18 : .31));
      for (let i = 0; i <= 24; i++) {
        const angle = i * Math.PI / 24;
        p.path([[cx, bottom], [cx + Math.cos(angle) * radius, bottom - Math.sin(angle) * radius]], c.accent, 4, false);
      }
      p.circle(cx, bottom, radius * 1.1, c.accent);
      p.block(cx - radius, bottom, radius * 2, radius * .55, c.paper);
      p.block(x, bottom, width, 6, c.foreground);
      drawCopy(p, key, top(height - radius - 8), true);
      break;
    }
  }
}

export const posterTemplates = Object.fromEntries(POSTER_IDS.map(id => {
  const key = id.split("-")[1] as Poster;
  const [background, foreground, accent, family, tagline] = styles[key];
  const instagram = id.startsWith("instagram-");
  const platform = instagram ? "Instagram" : "TikTok";
  const template = publication({
    id, category: "Social", name: POSTERS[key] + " · " + platform, tagline,
    audience: instagram ? "Instagram feed posts and carousels." : "TikTok photo posts and vertical stories.",
    preview: { background, foreground, accent, sampleHeading: POSTERS[key],
      fontFamily: family === 4 ? "Georgia, serif" : family === 3 ? "monospace" : family === 5 ? "cursive" : "Arial, sans-serif" },
  }, p => poster(p, key), { adaptive: false, css: family === 5 ? handwriting : undefined });
  return [id, template];
})) as Record<PosterId, TemplateDef>;
