import { EXPORT_DIMENSIONS } from "../export/dimensions";
import { escapeXml } from "../render/system/panelChrome";
import { fitText } from "../render/system/typography";
import { sourceLabel } from "../shared/source";
import { mixColors, resolveColors, storyColors } from "../shared/storyColors";
import { panelPrimary } from "./panelCopy";
import type { AttributionRenderInput, PanelRenderInput, TemplateDef } from "./types";

/** Keep generated diagrams intact. Only style the frame around the artwork. */
export function artworkTemplate(identity: Omit<TemplateDef, "renderPanel" | "renderAttribution">): TemplateDef {
  async function render({ explainer, format }: AttributionRenderInput, input?: PanelRenderInput) {
    const { w, h } = EXPORT_DIMENSIONS[format];
    const wide = w > h, tall = h > w;
    const glass = identity.id === "aurora-glass";
    const panel = input?.panel;
    const c = resolveColors(identity.preview, storyColors(explainer, identity.id), panel?.themeColor);
    const heading = panel?.heading || explainer.title;
    const body = panel ? panelPrimary(panel) : explainer.summary;
    const source = sourceLabel(explainer.url);
    const visual = panel?.content;
    const number = input ? String(input.panelIndex).padStart(2, "0") + " / " + String(input.totalPanels).padStart(2, "0") : "SOURCE";
    const pad = wide ? 34 : 50;
    const gap = tall ? 26 : 18;
    const width = w - 2 * pad;
    const height = h - 2 * pad - 64 - gap * 2;
    const split = wide && visual;
    const textWidth = split ? 420 : width;
    const titleHeight = !visual ? height * .46 : split ? (body.length > 220 ? 189 : 242)
      : tall ? 350 : heading.length > 72 ? 240 : 192;
    const bodyHeight = !body ? 0 : visual ? (split ? height - gap - titleHeight : tall ? 280 : body.length > 240 ? 228 : 172) : height * .25;
    const font = (text: string, boxW: number, boxH: number, size: number) =>
      fitText(text, { width: boxW * (/[一-龥ぁ-ヿ가-힣]/u.test(text) ? .49 : .87),
        height: boxH, minSize: 8, maxSize: size, lineHeight: 1.25 }).size;
    const accent = c.accent;
    const haze = mixColors(accent, "#9375FF", .65);
    const glow = glass && c.background !== "transparent"
      ? `radial-gradient(ellipse at 90% 25%,${accent}38,transparent 53%),radial-gradient(ellipse at 8% 74%,${haze}55,transparent 55%)`
      : "none";
    const framed = glass
      ? `background:linear-gradient(125deg,${c.foreground}26,${c.foreground}08);border:2px solid ${c.foreground}38;box-shadow:0 18px 60px #0002`
      : `background:${c.surface};border:2px solid ${c.rule}`;
    const visualHtml = visual
      ? `<section><div class="art">${visual}</div></section>`
      : !panel && /^https?:\/\//i.test(explainer.url)
        ? `<aside>${escapeXml(explainer.url)}</aside>` : "";
    return `<!doctype html><html lang="en"><meta charset="utf-8"><style>
      *{box-sizing:border-box}html,body{margin:0;width:${w}px;height:${h}px;background:${c.background};color:${c.foreground};font-family:Arial,sans-serif}
      body{background-image:${glow};padding:${pad}px;display:grid;grid-template-rows:64px 1fr;gap:${gap}px;overflow:hidden}
      header{display:flex;align-items:center;gap:20px;font-size:22px;font-weight:700}
      header i{width:32px;height:32px;background:${accent};border-radius:${glass ? "50%" : "8px"};box-shadow:inset 0 0 0 8px ${c.foreground}22}
      header span{margin-right:auto;max-width:54%;overflow-wrap:anywhere;font-size:${font(source,width*.54,59,23)}px}
      header b{border-radius:32px;padding:12px 24px;color:${c.onAccent};background:${accent};font:600 20px monospace}
      main{display:grid;gap:${gap}px;min-height:0;grid-template-columns:${split ? textWidth+"px 1fr" : "100%"};
        grid-template-rows:${titleHeight}px ${split ? "" : "minmax(0,1fr)"} ${bodyHeight}px}
      main>*{min-width:0;min-height:0;border-radius:32px;overflow-wrap:anywhere}
      h1,p,aside{display:flex;align-items:center;margin:0;line-height:1.15;padding:20px 29px}
      h1{letter-spacing:-.04em;font-size:${font(heading,textWidth-58,titleHeight-40,tall?116:86)}px;
        ${glass ? "padding-left:0" : "background:"+accent+";color:"+c.onAccent}}
      section{padding:${glass ? 19 : 12}px;${framed};${split ? "grid-area:1 / 2 / 3 / 3;" : ""}}
      .art{width:100%;height:100%;display:grid;place-items:center;background:white;color:#18191C;border-radius:19px;overflow:hidden;grid-template:100% / 100%}
      .art>svg{width:100%;height:100%;display:block}
      p{grid-row:-2;${framed};font-size:${font(body,textWidth-66,bodyHeight-48,tall?54:36)}px}
      aside{font-size:${font(explainer.url,width-58,height*.21,34)}px;color:${c.accentText}}
    </style><body><header><i></i><span>${escapeXml(source)}</span><b>${escapeXml(number)}</b></header>
    <main><h1>${escapeXml(heading)}</h1>${visualHtml}${body ? `<p>${escapeXml(body)}</p>` : ""}</main></body></html>`;
  }
  return { ...identity, nativeColors: true, renderPanel: input => render(input, input), renderAttribution: input => render(input) };
}
