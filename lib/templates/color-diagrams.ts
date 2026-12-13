import { readableInk, resolveColors, storyColors, type StoryColors } from "../shared/storyColors";
import { EXPORT_DIMENSIONS } from "../export/dimensions";
import { sourceLabel } from "../shared/source";
import type { RenderedPanel, TemplateId } from "../shared/schemas";
import { panelItems, panelKicker, panelPrimary, type EditablePanelItem } from "./panelCopy";
import { colorDiagramSvg, DiagramDrawing, INK, MUTED, inset, type Bounds, type Point } from "./diagramDrawing";
import type { TemplateDef } from "./types";

import {
  DIAGRAMS, DIAGRAM_NAMES, diagramFor, diagramPaper, type DiagramPalette, type DiagramLayout, type ColorDiagramId,
} from "../shared/diagramPalettes";

export { colorDiagramSvg } from "./diagramDrawing";
export { COLOR_DIAGRAM_IDS } from "../shared/diagramPalettes";

function tint(hex: string, ratio = .29) {
  return "#" + [1, 3, 5].map(offset => {
    const value = parseInt(hex.slice(offset, offset + 2), 16);
    return Math.round(255 + (value - 255) * ratio).toString(16).padStart(2, "0");
  }).join("");
}

type DrawingPalette = Pick<DiagramPalette, "family" | "id"> & {
  stages: readonly string[]; focus: string; ink: string; customStages: boolean;
};

type Stage = EditablePanelItem & { group?: string };
type Connection = [number, number];

function diagramContent(panel: RenderedPanel) {
  const plan = panel.plan;
  let items: Stage[] = panelItems(panel);
  const nodes = plan?.nodes ?? [];
  const overridden = Boolean(panel.copyOverrides?.items);
  const usesNodes = !overridden && nodes.length > 0 && items.length === nodes.length &&
    items.every((item, i) => item.title === nodes[i].label && item.detail === (nodes[i].subtitle ?? ""));
  const links: Connection[] = [];
  let focus = 0;
  if (usesNodes) {
    items = items.map((item, i) => ({ ...item, group: nodes[i].group ?? undefined }));
    focus = Math.max(0, nodes.findIndex(node => node.role === "highlight"));
    const indices = new Map(nodes.map((node, i) => [node.id, i]));
    for (const edge of plan?.edges ?? []) {
      const from = indices.get(edge.from);
      const to = indices.get(edge.to);
      if (from !== undefined && to !== undefined && from !== to) links.push([from, to]);
    }
  } else if (!overridden && (plan?.framework?.steps.length || plan?.timeline?.length || plan?.beforeAfter)) {
    for (let i = 1; i < items.length; i++) links.push([i - 1, i]);
  }
  if (!items.length && !overridden) {
    if (plan?.stat) items = [{ title: plan.stat.value, detail: plan.stat.label }];
    else if (plan?.metaphor) {
      const { items: slots, poles } = plan.metaphor;
      items = slots.length
        ? slots.map(slot => ({ title: slot.name, detail: slot.sub ?? "" }))
        : poles.map(pole => ({ title: pole.label, detail: pole.sub ?? "" }));
    }
  }
  // The largest supported chart has 3 series of 12 points. An unbounded
  // imported graph can be larger, so reserve its last cell for an overflow count.
  if (items.length > 36) {
    items = [...items.slice(0, 35), { title: `+ ${items.length - 35} more`, detail: "" }];
    return { items, links: links.filter(([a, b]) => a < 35 && b < 35), focus: focus < 35 ? focus : 0 };
  }
  return { items, links, focus };
}

// Split only on natural boundaries. A single sentence stays in one box.
function detailRows(detail: string) {
  const [first, ...rest] = detail.trim().split(/\s+[·•]\s+|\n+|(?<=[.!?])\s+(?=[A-Z])/u);
  return [first, rest.join(" · ")].filter(Boolean);
}

type StagePosition = { main: Bounds; top: Bounds; bottom: Bounds; row: number };
const centerX = (b: Bounds) => b.x + b.w / 2;
const centerY = (b: Bounds) => b.y + b.h / 2;

function drawStage(
  drawing: DiagramDrawing, area: Bounds, item: Stage, i: number,
  focused: boolean, stagger: number, scale: number, palette: DrawingPalette
): Omit<StagePosition, "row"> {
  const color = palette.stages[i % palette.stages.length];
  const details = detailRows(item.detail);
  const gap = Math.min(13 * scale, area.h * .04);
  const labelH = item.group ? Math.min(44 * scale, area.h * .16) : 0;
  const available = area.h - labelH - gap * details.length;
  const headH = Math.min(98 * scale, available * (details.length === 0 ? 1 : details.length === 1 ? .39 : .31));
  const detailH = Math.min((available - headH) / Math.max(1, details.length), 175 * scale);
  const total = labelH + headH + (detailH + gap) * details.length;
  const y = area.y + (area.h - total) / 2 + stagger;
  const main = { ...area, y: y + labelH, h: headH };
  const radius = Math.min(16 * scale, headH * .24);
  const badge = Math.min(26 * scale, headH * .42, area.w * .14);
  const highlightTitle = focused && !details.length;
  if (item.group) {
    drawing.label(item.group.toUpperCase(), { ...area, y, h: labelH - 4 }, 16 * scale, { bold: true });
  }
  const fill = highlightTitle ? palette.focus : color;
  const labelInk = readableInk(fill, INK);
  drawing.box(main, fill, radius, highlightTitle ? palette.ink : drawing.ink, highlightTitle ? 4 : 2.5);
  const cx = area.x + badge * .82;
  drawing.circle(cx, centerY(main), badge, labelInk);
  drawing.label(String(i + 1), { x: cx - badge / 2, y: centerY(main) - badge / 2, w: badge, h: badge },
    badge * .51, { color: readableInk(labelInk), bold: true });
  const offset = badge * 1.55;
  drawing.label(item.title, { x: main.x + offset, y: main.y + 4, w: main.w - offset - 9, h: main.h - 8 },
    (area.w < 260 ? 20 : 24) * scale, { bold: true, color: labelInk });

  let bottom = main;
  details.forEach((detail, index) => {
    bottom = { ...area, y: bottom.y + bottom.h + gap, h: detailH };
    const highlight = focused && index === details.length - 1;
    const detailFill = highlight ? palette.focus : tint(color);
    drawing.box(bottom, detailFill, radius, highlight ? palette.ink : drawing.ink, highlight ? 4 : 2.3);
    drawing.label(detail, inset(bottom, 10, Math.min(10, detailH * .12)), 21 * scale, { bold: highlight, color: readableInk(detailFill, INK) });
  });
  return { main, top: { ...main, y, h: main.h + labelH }, bottom };
}

function drawProcess(
  drawing: DiagramDrawing, area: Bounds, item: Stage, i: number, connected: boolean, scale: number, palette: DrawingPalette
): Omit<StagePosition, "row"> {
  const midH = Math.min(100 * scale, area.h * .23);
  const gap = Math.min(54 * scale, area.h * .115);
  const endH = Math.min(175 * scale, (area.h - midH) / 2 - gap);
  const detail = item.detail.trim();
  const hasInput = connected || item.group;
  const midY = centerY(area) - midH / 2 + (hasInput ? 0 : 1) * (endH + gap) / 2
    - (detail ? 0 : 1) * (endH + gap) / 2;
  const main = { ...area, y: midY, h: midH };
  const top = detail ? { ...area, y: midY - gap - endH, h: endH } : main;
  const bottom = hasInput ? { ...area, y: midY + midH + gap, h: endH } : main;
  const cx = centerX(main);
  const link = (from: Bounds, to: Bounds) => {
    const pad = Math.min(5, gap * .16);
    drawing.path([[cx, from.y - pad], [cx, to.y + to.h + pad]], drawing.ink, Math.min(2.2, gap / 8), connected);
  };
  const neon = palette.family === "Neon";
  const color = neon || palette.customStages ? palette.stages[i % palette.stages.length] : palette.stages[3];
  function endpoint(box: Bounds, label: string, fill: string, size: number, bold: boolean) {
    drawing.box(box, neon ? tint(color, .23) : fill, neon ? 12 : 1);
    drawing.label(label, inset(box, 10, 6), size * scale, { bold, color: INK });
  }
  if (detail) {
    endpoint(top, detail, tint(palette.stages[2], .23), 21, false);
    link(main, top);
  }
  drawing.box(main, color, midH / 2);
  drawing.label(hasInput ? item.group || `Step ${i + 1}` : item.title, inset(main, 14, 5), 24 * scale, { bold: true, color: readableInk(color, INK) });
  if (hasInput) {
    endpoint(bottom, item.title, tint(palette.stages[palette.id === "classic" ? 3 : 0], .24), 23, true);
    link(bottom, main);
  }
  return { main, top, bottom };
}

// Dense charts and long timelines have room for a single label per cell.
function drawCompact(drawing: DiagramDrawing, cell: Bounds, item: Stage, i: number,
  layout: DiagramLayout, focused: boolean, palette: DrawingPalette) {
  const main = inset(cell, 0, 1);
  const color = focused ? palette.focus : palette.stages[i % palette.stages.length];
  drawing.box(main, color, layout === "process-flow" ? main.h / 2 : 8, focused ? palette.ink : drawing.ink, 1.8);
  const label = [item.group, item.title, item.detail].filter(Boolean).join(" · ");
  drawing.label(label, inset(main, 12, 3), 19, { bold: true, color: readableInk(color, INK) });
  return { main, top: main, bottom: main };
}

// A process hands its result to the next input. Wrap around the outside of
// the row so an intervening callout never hides the connector.
function connect(drawing: DiagramDrawing, a: StagePosition, b: StagePosition, flow: boolean,
  area: Bounds, rowStart: (row: number) => number, gapY: number) {
  const leftToRight = a.main.x < b.main.x;
  const sign = leftToRight ? 1 : -1;
  const from = flow ? a.top : a.main;
  const to = flow ? b.bottom : b.main;
  const x1 = centerX(from) + sign * (from.w / 2 + 5);
  const x2 = centerX(to) - sign * (to.w / 2 + 6);
  const y1 = flow ? from.y + from.h - 5 : centerY(from);
  const y2 = flow ? to.y + 5 : centerY(to);
  let points: Point[];
  if (a.row !== b.row) {
    const exit = from.x + from.w + 22;
    const entry = to.x - 22;
    const track = rowStart(b.row) - gapY / 2;
    points = [[from.x + from.w + 5, centerY(from)], [exit, centerY(from)]];
    if (from.x + from.w < area.x + area.w - 1) {
      // An internal column needs to clear the other rows before descending.
      const above = rowStart(a.row) - Math.min(16, gapY / 2);
      points.push([exit, above], [area.x + area.w + 22, above]);
    }
    points.push([area.x + area.w + 22, track], [entry, track], [entry, centerY(to)], [to.x - 6, centerY(to)]);
  } else if (Math.abs(a.main.x - b.main.x) < a.main.w * 1.9) {
    points = [[x1, y1], [x2, y2]];
  } else {
    const track = rowStart(a.row) - Math.min(12, gapY / 2);
    const exit = x1 + sign * 17, entry = x2 - sign * 17;
    points = [[x1, y1], [exit, y1], [exit, track], [entry, track], [entry, y2], [x2, y2]];
  }
  drawing.path(points);
}

function focusNote(drawing: DiagramDrawing, target: Bounds, area: Bounds, note: string, scale: number, palette: DrawingPalette) {
  const left = centerX(target) < centerX(area);
  const sign = left ? 1 : -1;
  const branchX = centerX(target);
  const x = left ? branchX + 45 : area.x;
  const w = left ? area.x + area.w - x : branchX - x - 45;
  const card = { x, y: area.y, w, h: area.h };
  const endX = left ? x : x + w;
  const cy = centerY(card);
  drawing.path([[branchX, target.y + target.h + 2], [branchX, cy], [endX - sign * 6, cy]], palette.ink, 3.3, true, true);
  drawing.box(card, tint(palette.focus, .08), 15, palette.ink, 3.2);
  drawing.label(note, inset(card, 17, 8), 23 * scale, { align: "left", bold: true, color: INK });
}

function diagramGrid(drawing: DiagramDrawing, area: Bounds, panel: RenderedPanel, template: DiagramLayout, palette: DrawingPalette,
  items: Stage[], links: Connection[], focus: number, scale: number) {
  const flow = template === "process-flow";
  const note = template === "focus-callout" ? panelPrimary(panel).trim() : "";
  const tall = scale > 1;
  const maxColumns = tall ? 2 : 4;
  const rows = Math.ceil(items.length / maxColumns);
  const columns = Math.ceil(items.length / rows);
  const focusRow = Math.floor(focus / columns);
  const noteHeight = note ? Math.min(area.h * (rows > 2 ? .2 : .29), 145 * scale) : 0;
  const gapY = Math.min(60, (area.h - noteHeight) * .23 / rows);
  const rowHeight = (area.h - noteHeight - gapY * (rows - 1)) / rows;
  const compact = rowHeight < 144;
  const gapX = flow ? 58 : 51;
  const width = Math.min((area.w - (columns - 1) * gapX) / columns, columns === 1 ? 700 : 490);
  const positions: StagePosition[] = [];
  const rowStart = (row: number) => area.y + row * (rowHeight + gapY) + (row > focusRow ? noteHeight : 0);

  items.forEach((item, i) => {
    const row = Math.floor(i / columns);
    const count = Math.min(columns, items.length - row * columns);
    const column = i % columns;
    const offset = (area.w - count * width - (count - 1) * gapX) / 2;
    const shift = !flow && !compact && count > 1 ? Math.min(34 * scale, rowHeight * .07) : 0;
    const cell = {
      x: area.x + offset + column * (width + gapX), y: rowStart(row) + shift,
      w: width, h: rowHeight - 2 * shift,
    };
    const focused = template === "focus-callout" && focus === i;
    const stage = compact
      ? drawCompact(drawing, cell, item, i, template, focused, palette)
      : flow
        ? drawProcess(drawing, cell, item, i, links.some(pair => pair.includes(i)), scale, palette)
        : drawStage(drawing, cell, item, i, focused, column % 2 ? -shift : shift, scale, palette);
    positions.push({ ...stage, row });
  });
  for (const [from, to] of links) {
    const a = positions[from], b = positions[to];
    connect(drawing, a, b, flow && !compact, area, rowStart, gapY);
  }
  if (note) {
    focusNote(drawing, positions[focus].bottom, {
      ...area, y: rowStart(focusRow) + rowHeight + noteHeight * .2, h: noteHeight * .8,
    }, note, scale, palette);
  }
}

/** One geometry model drives picker previews, native editing and all export formats. */
export function colorDiagramShapes(
  panel: RenderedPanel, id: TemplateId, w = 1080, h = 1080, footer?: { source: string; page: string },
  colors: StoryColors | undefined = panel.storyColors
) {
  const diagram = diagramFor(id);
  if (!diagram) throw new Error("Unknown diagram template");
  const { layout, palette: base } = diagram;
  const theme = resolveColors({ background: diagramPaper(base), foreground: INK, accent: base.ink }, colors, panel.themeColor);
  const palette: DrawingPalette = {
    ...base, stages: colors?.stages ?? base.stages, focus: colors?.focus ?? base.focus,
    ink: theme.accent, customStages: Boolean(colors?.stages),
  };
  const drawing = new DiagramDrawing(theme.foreground);
  const muted = colors ? theme.muted : MUTED;
  const tall = h > 1400, wide = h < 800;
  const scale = tall ? 1.4 : wide ? .92 : 1;
  const margin = wide ? 46 : 56;
  const width = w - margin * 2;
  const { items, links, focus } = diagramContent(panel);
  const primary = panelPrimary(panel);
  const accent = colors ? theme.accentText : theme.accent;

  // Preserve the full slide bounds in the editable scene, even on clear paper.
  drawing.box({ x: 0, y: 0, w, h }, theme.background, 0, "transparent", 0);
  const y = wide ? 24 : tall ? 82 : 52;
  const swatch = 15 * scale;
  if (colors?.accent || panel.themeColor) {
    drawing.box({ x: w - margin - swatch * 3, y: y + swatch * .7, w: swatch * 3, h: swatch * .6 }, theme.accent, 5, "transparent", 0);
  }
  palette.stages.forEach((color, i) => {
    const cx = margin + swatch / 2 + i * swatch * 1.33;
    if (color === "#FFFFFF") drawing.circle(cx, y + swatch, swatch + 2, "#B8C0CA");
    drawing.circle(cx, y + swatch, swatch, color);
  });
  const kicker = panelKicker(panel, panel.plan?.framework?.label || DIAGRAM_NAMES[layout]);
  drawing.label(kicker.toUpperCase(), {
    x: margin + swatch * 5.6, y, w: width - swatch * (colors?.accent || panel.themeColor ? 10 : 5.6), h: swatch * 2,
  }, 16 * scale, { bold: true, align: "left", color: accent });

  const headerY = y + swatch * 2.6;
  const titleHeight = wide ? 87 : tall ? 226 : 151;
  drawing.label(panel.heading, { x: margin, y: headerY, w: width, h: titleHeight },
    wide ? 43 : tall ? 69 : 56, { bold: true, align: "left" });
  const titleBottom = headerY + titleHeight;
  const bottom = h - (wide ? 70 : tall ? 142 : 106);
  const hasSummary = items.length > 0 && primary.trim() && layout !== "focus-callout";
  const summaryH = hasSummary ? (wide ? 64 : tall ? 162 : 110) : 0;
  const top = titleBottom + summaryH + (wide ? 20 : 36);
  if (hasSummary) {
    drawing.label(primary, { x: margin, y: titleBottom, w: width, h: summaryH },
      wide ? 22 : 28 * scale, { color: muted, align: "left" });
  }
  const area = { x: margin, y: top, w: width, h: bottom - top };
  if (!items.length) {
    // Quotes, cover panels and attribution do not have a sequence to draw.
    const field = inset(area, wide ? 40 : 12, area.h * .12);
    const fill = layout === "focus-callout" ? palette.focus : palette.stages[layout === "process-flow" ? 3 : 1];
    drawing.box(field, tint(fill, .28), layout === "process-flow" ? 72 : 22, palette.ink, 3);
    drawing.label(primary, inset(field, 46, 24), 40 * scale, { bold: true, color: INK });
  } else {
    diagramGrid(drawing, area, panel, layout, palette, items, links, focus, scale);
  }
  if (footer) {
    const rule = h - (wide ? 51 : 75);
    drawing.path([[margin, rule], [w - margin, rule]], colors ? theme.rule : "#CED4DA", 1.5, false);
    const line = { x: margin, y: rule + 5, w: width, h: wide ? 35 : 53 };
    drawing.label(footer.source, { ...line, w: width * .7 }, 16 * scale, { align: "left", color: muted });
    drawing.label(footer.page, { ...line, x: margin + width * .71, w: width * .29 },
      16 * scale, { bold: true, align: "right" });
  }
  return drawing.shapes;
}

const TAGLINES = {
  "color-roadmap": "Follow numbered stages and see the details behind each one.",
  "process-flow": "Trace how each step feeds into the next.",
  "focus-callout": "Highlight one detail and explain why it matters.",
};

function makeTemplate({ id, layout, palette }: typeof DIAGRAMS[number]): TemplateDef {
  const background = diagramPaper(palette);
  function render(panel: RenderedPanel, format: keyof typeof EXPORT_DIMENSIONS, source: string, page: string, colors?: StoryColors) {
    const { w, h } = EXPORT_DIMENSIONS[format];
    const shapes = colorDiagramShapes({ ...panel, storyColors: colors }, id, w, h, { source, page });
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"/><style>html,body{margin:0;width:${w}px;height:${h}px;background:${colors?.background ?? background};overflow:hidden}svg{display:block}</style></head><body>${colorDiagramSvg(shapes, w, h)}</body></html>`;
  }
  return {
    id, name: palette.id === "classic" ? DIAGRAM_NAMES[layout] : `${DIAGRAM_NAMES[layout]} · ${palette.name}`,
    category: "Diagrams", tagline: TAGLINES[layout], audience: "Educators, researchers, and technical writers",
    preview: {
      background, foreground: INK, accent: palette.ink, sampleHeading: DIAGRAM_NAMES[layout],
      fontFamily: "Arial, Helvetica, sans-serif",
    },
    async renderPanel({ panel, format, explainer, panelIndex, totalPanels }) {
      return render(panel, format, sourceLabel(explainer.url), `${panelIndex} / ${totalPanels}  ·  readopp`, storyColors(explainer, id));
    },
    async renderAttribution({ explainer, format }) {
      return render({
        sectionId: "source", heading: explainer.title, caption: explainer.summary,
        format: "svg", content: "", validated: true, fallback: false, edited: false,
        copyOverrides: { kicker: "Original source" },
      }, format, sourceLabel(explainer.url), "Made with Readopp", storyColors(explainer, id));
    },
  };
}

export const colorDiagramTemplates = Object.fromEntries(
  DIAGRAMS.map(diagram => [diagram.id, makeTemplate(diagram)])
) as Record<ColorDiagramId, TemplateDef>;
