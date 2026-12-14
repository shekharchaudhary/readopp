import { EXPORT_DIMENSIONS } from "../export/dimensions";
import type { RenderedPanel } from "../shared/schemas";
import { sourceLabel } from "../shared/source";
import { resolveColors, storyColors } from "../shared/storyColors";
import { colorDiagramSvg, DiagramDrawing, type Bounds } from "./diagramDrawing";
import { panelItems, panelKicker, panelPrimary, type EditablePanelItem } from "./panelCopy";
import type { AttributionRenderInput, PanelRenderInput, TemplateDef } from "./types";

type Theme = ReturnType<typeof resolveColors>;
type Identity = Pick<TemplateDef, "id" | "name" | "category" | "tagline" | "audience" | "preview">;
type Copy = {
  heading: string; body: string; kicker: string; items: EditablePanelItem[];
  source: string; number: string; folio: string; progress: number;
};

export const number = (n: number) => String(n).padStart(2, "0");

function details(panel: RenderedPanel): EditablePanelItem[] {
  const items = panelItems(panel);
  if (panel.copyOverrides?.items) return items;
  const { stat, metaphor, keyFindings, quoteCard } = panel.plan ?? {};
  if (keyFindings && !panel.plan?.framework) {
    return keyFindings.findings.map(({ title, figure, detail }) => ({
      title: figure || title,
      detail: [figure && title !== figure && title, detail].filter(Boolean).join(" · "),
    }));
  }
  if (items.length) return items;
  if (stat) return [{ title: stat.value, detail: stat.label }];
  if (quoteCard?.attribution) return [{ title: quoteCard.attribution, detail: quoteCard.context ?? "" }];
  if (metaphor?.poles?.length) return metaphor.poles.map(p => ({ title: p.label, detail: p.sub ?? "" }));
  return metaphor?.items?.map(i => ({ title: i.name, detail: i.sub ?? "" })) ?? [];
}

function copyFor(input: PanelRenderInput | AttributionRenderInput): Copy {
  const { explainer } = input;
  if (!("panel" in input)) {
    return {
      heading: explainer.title, body: explainer.summary, kicker: "Source",
      source: "Made with Readopp", number: "↗", folio: "SOURCE", progress: 1,
      items: [{ title: sourceLabel(explainer.url), detail: /^https?:\/\//i.test(explainer.url) ? explainer.url : "" }],
    };
  }
  const { panel, panelIndex, totalPanels } = input;
  const items = details(panel).filter(item => item.title.trim() || item.detail.trim());
  const kicker = panel.plan?.framework?.label || panel.plan?.keyFindings?.label || "Reading notes";
  return {
    heading: panel.heading, body: panelPrimary(panel), kicker: panelKicker(panel, kicker),
    source: sourceLabel(explainer.url), number: number(panelIndex), progress: panelIndex / Math.max(1, totalPanels),
    folio: number(panelIndex) + " / " + number(totalPanels),
    // Preserve all ten editable items. Longer generated chart series are excerpts.
    items: items.length > 10 ? [...items.slice(0, 9), { title: "+" + (items.length - 9), detail: "more" }] : items,
  };
}

type TextStyle = NonNullable<Parameters<DiagramDrawing["label"]>[3]>;

export class Page extends DiagramDrawing {
  readonly wide: boolean;
  readonly tall: boolean;
  constructor(readonly w: number, readonly h: number, readonly theme: Theme, readonly copy: Copy) {
    super(theme.foreground);
    this.wide = w > h;
    this.tall = h > w;
  }

  block(x: number, y: number, w: number, h: number, fill: string, radius = 0) {
    this.box({ x, y, w, h }, fill, radius, "transparent", 0);
  }

  write(value: string, x: number, y: number, w: number, h: number, size: number, style: TextStyle = {}) {
    if (!value.trim()) return;
    // Allow extra space for display capitals and full-width glyphs. Limit
    // headline size so an ordinary word never breaks just to fill a tall page.
    const mono = style.family === 3;
    const capitals = value.match(/[A-Z]/g)?.length ?? 0;
    const fullWidth = /[\p{Script=Han}\p{Script=Hangul}\p{Script=Katakana}\p{Script=Hiragana}]/u.test(value);
    const widthScale = fullWidth ? .5 : mono ? 1 : capitals > value.length * .45 ? .76 : 1;
    const longest = Math.max(...value.split(/\s+/).map(word => word.length));
    const wordLimit = longest > 18 ? size : w * widthScale / (Math.max(1, longest) * .66);
    this.label(value, { x, y, w, h }, Math.min(size, wordLimit), { align: "left", widthScale, ...style });
  }

  grid(area: Bounds, columns: number, gap: number,
    draw: (item: EditablePanelItem, i: number, bounds: Bounds) => void) {
    const { items } = this.copy;
    const rows = Math.ceil(items.length / columns);
    items.forEach((item, i) => {
      const row = Math.floor(i / columns);
      const count = Math.min(columns, items.length - row * columns);
      const w = (area.w + gap) / count - gap;
      const h = (area.h + gap) / rows - gap;
      draw(item, i, { x: area.x + (i % columns) * (w + gap), y: area.y + row * (h + gap), w, h });
    });
  }

  pair(item: EditablePanelItem, b: Bounds, title: TextStyle, body: TextStyle, size: number) {
    const { x, y, w, h } = b;
    const part = item.detail && item.title ? h * .42 : item.title ? h : 0;
    this.write(item.title, x, y, w, part, size, { bold: true, ...title });
    this.write(item.detail, x, y + part, w, h - part, size * .65, body);
  }

  rows(area: Bounds, draw: (item: EditablePanelItem, i: number, bounds: Bounds) => void) {
    const { items } = this.copy;
    items.forEach((item, i) => {
      const h = area.h / items.length;
      draw(item, i, { ...area, y: area.y + i * h, h });
    });
  }
}

// Reserve the custom composition for normal copy. Long lists need a denser
// index. Standalone statistics and quotations get their own display hierarchy.
function adaptivePage(p: Page, input: PanelRenderInput, identity: Identity) {
  const { w, h, copy, tall, wide, theme: c } = p;
  const plan = input.panel.plan;
  const list = copy.items;
  const stat = plan?.stat && list.length === 1 && list[0].title === plan.stat.value && !input.panel.copyOverrides?.items;
  const quote = plan?.quoteCard && copy.body === plan.quoteCard.text && list.length <= 1;
  const dense = list.length > 6 || list.reduce((len, item) => len + item.title.length + item.detail.length, 0) > 570;
  const essay = !list.length && copy.body.length > 235;
  if (!dense && !stat && !quote && !essay) return false;

  const font = identity.preview.fontFamily;
  const family = /mono/i.test(font) ? 3 : /Georgia/i.test(font) ? 4 : 2;
  const head = { family, bold: true } as const;
  const edge = wide ? 38 : 62;
  const width = w - 2 * edge;
  const top = wide ? 64 : 98;
  const end = h - top;
  p.block(edge, top * .37, 31, top * .26, c.accent);
  p.write(copy.kicker, edge + 50, 0, width - 240, top, 24, head);
  p.write(copy.folio, w - edge - 182, 0, 182, top, 21, { family: 3, align: "right" });
  p.block(edge, top, width, 2, c.rule);
  p.block(edge, end, width, 2, c.rule);
  p.write(copy.source, edge, end, width - 178, top, 21, { color: c.muted });
  p.write("Readopp", w - edge - 163, end, 163, top, 25, { ...head, align: "right" });
  const area = end - top;
  if (stat || quote) {
    const hero = stat ? list[0].title : copy.body;
    const byline = stat ? list[0].detail : list.map(i => [i.title, i.detail].filter(Boolean).join(" · ")).join("");
    const rest = stat && copy.body !== byline ? copy.body : "";
    p.write(copy.heading, edge, top, width, area * .21, tall ? 78 : 52, head);
    p.block(edge, top + area * .22, width, 7, c.accent);
    const share = rest ? .36 : byline ? .53 : .7;
    p.write(hero, edge, top + area * .25, width, area * share, stat ? 270 : 119, { ...head, color: c.accentText });
    p.write(byline, edge, top + area * (.25 + share), width, area * .16, tall ? 52 : 39, head);
    if (rest) p.write(rest, edge, top + area * .78, width, area * .2, tall ? 46 : 32, { color: c.muted });
  } else {
    const title = area * (dense ? .18 : .31);
    const intro = copy.body ? area * (dense ? .14 : .63) : 0;
    p.write(copy.heading, edge, top, width, title, tall ? 100 : 75, head);
    p.write(copy.body, edge, top + title, width, intro, dense ? 34 : 51, { family, color: c.muted });
    const start = top + intro + title + 12;
    const cols = tall ? 1 : 2;
    p.grid({ x: edge, y: start, w: width, h: end - start - 6 }, cols, wide ? 8 : 16, (item, i, b) => {
      p.block(b.x, b.y, b.w - 12, 2, c.rule);
      p.write(number(i + 1), b.x, b.y, 52, b.h, 25, { ...head, color: c.accentText });
      p.write(item.title, b.x + 58, b.y + 4, item.detail ? b.w * .32 : b.w - 68, b.h - 6, 34, head);
      p.write(item.detail, b.x + 68 + b.w * .32, b.y + 4, b.w * .68 - 82, b.h - 6, 28, { family });
    });
  }
  return true;
}

export function publication(identity: Identity, draw: (page: Page) => void, options?: { adaptive?: boolean; css?: () => string }): TemplateDef {
  function compose(input: PanelRenderInput | AttributionRenderInput) {
    const { w, h } = EXPORT_DIMENSIONS[input.format];
    const theme = resolveColors(identity.preview, storyColors(input.explainer, identity.id),
      "panel" in input ? input.panel.themeColor : undefined);
    const page = new Page(w, h, theme, copyFor(input));
    if (options?.adaptive === false || !("panel" in input) || !adaptivePage(page, input, identity)) draw(page);
    return page;
  }

  async function render(input: PanelRenderInput | AttributionRenderInput) {
    const { w, h, theme, shapes, copy } = compose(input);
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"/><style>html,body{margin:0;width:${w}px;height:${h}px;background:${theme.background};overflow:hidden}svg{display:block}${options?.css?.() ?? ""}</style></head><body>${colorDiagramSvg(shapes, w, h, copy.heading)}</body></html>`;
  }

  return {
    ...identity,
    drawPanel: input => compose(input).shapes,
    renderPanel: render,
    renderAttribution: ({ explainer, format }) => render({ explainer, format }),
  };
}
