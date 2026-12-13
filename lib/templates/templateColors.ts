import { resolveColors, storyColors, templateDefaults, type StoryColors } from "../shared/storyColors";
import type { BrandKit, Explainer, TemplateId } from "../shared/schemas";
import type { TemplateDef } from "./types";

// This is shared by HTML templates, the native editor, video chrome and PNG capture.
// A previously chosen panel accent is more specific than a story-wide palette.
export function templateColors(template: TemplateDef, explainer: Explainer, brand?: BrandKit | null, panelAccent?: string) {
  const colors = storyColors(explainer, template.id);
  return resolveColors(templateDefaults(template.id, template.preview, brand?.color), colors, panelAccent);
}

// Some identities rotate colors by slide or use one color for multiple roles.
// These rules keep their specific elements readable without changing the
// typography, source artwork, QR codes or layout.
function identityRules(id: TemplateId, theme: ReturnType<typeof resolveColors>) {
  const { background, foreground: ink, accent, accentText, muted, surface, onAccent, paper, rule } = theme;
  switch (id) {
    case "receipt": return `.receipt{background-color:${background}} .stamp{opacity:1}`;
    case "index-card": return `.card{background-color:${background}} .card::before{width:3px;background:${accent}} .card::after{background:${surface}}`;
    case "notebook-cell": return `.out-tag{color:${accentText}}`;
    case "new-yorker-frame": return `.frame{border-color:${accent}} .top .name{color:${accentText}}`;
    case "editorial-brutalist": return `
      .page,.headline,.body{color:${ink}} .num{color:${accentText}} .headline .dot{background:${accent}}
      .stack{grid-template-columns:minmax(0,1fr) auto} .stack .headline{font-size:min(10vw,10vh)} .num{font-size:24vw}
      .footer{border-color:${ink}}
      .src-url{background:${accent};color:${onAccent}}`;
    case "galaxy-brain": return `
      .page,.tier-label,.headline,.src-url{color:${ink}} .body,.footer{color:${muted}}
      .top{color:${accentText}} .gauge .bar{background:${rule}} .gauge .bar.lit{background:${accent}}
      .sparkles circle{fill:${accent}}`;
    case "aurora-glass": return `
      .headline{background-image:linear-gradient(92deg,${ink} 35%,${accentText})}
      .top,.body,.footer,.src-label{color:${muted}} .top .pill,.src-url{color:${accentText}}
      .top .pill{border-color:${accent}} .card{border-color:${rule}}`;
    case "bento-grid": return `
      .tile,.content.textonly,.url-tile{background:${surface}} .numtile{background:${accent};color:${onAccent}}
      .kicker,.url-tile .lab{color:${accentText}} .src-url{color:${ink}}`;
    case "sticky-notes": return `
      .note .ink{color:#1F1F1F} .note.big,.note.center{background:${accent}!important;border-color:${accentText}!important}
      .note.big .ink,.note.center .ink{color:${onAccent}}`;
    case "tabloid-splash": return `
      .mast .brand,.src-url{color:${paper};background:${ink}} .kicker{background:${accent};color:${onAccent}}
      .headline .hit,.lead strong{color:${onAccent}} .lead{border-color:${accent}}`;
    case "highlighter-reader": return `
      .highlight{background-image:linear-gradient(${accent}44,${accent}44)}
      .passage-highlight{color:${onAccent}} .margin-note,.margin-arrow,.attr-label{color:${accentText}}`;
    case "kindle-highlight": return `.passage .h{background-image:linear-gradient(${accent}44,${accent}44)}`;
    case "risograph-zine": return `.top .blue,.src-url,.halftone-label{color:${ink}} .ribbon{color:${onAccent};background:${accent}}`;
    case "swiss-poster": return `.split article.after,.framework-step>span{color:${onAccent}}`;
    case "tachyon": return `.qr,.attribution-qr,.brand-logo{background:white} .index-tag{color:${muted}!important}`;
    case "data-story": return `
      .page .layout header .eyebrow,.page .report>header p,.page .report>header span{color:${paper}}
      .page .priorities article>b,.page .diagram .center,.page .meta b{color:${onAccent}}`;
    case "bold-social": return `.eyebrow{color:${onAccent}}`;
    default: return "";
  }
}

// Only translate tokens in the template's own stylesheet. Never replace
// matching strings in a user's text, links, embedded SVG or image data.
function applyColors(html: string, template: TemplateDef, colors: StoryColors, theme: ReturnType<typeof resolveColors>) {
  const { background, foreground, paper, accent, muted, rule, surface, accentText, onAccent } = theme;
  const preview = template.preview;
  const tokens = new Map<string, string>();
  for (const hex of ["#716E67","#625E57","#5D6E78","#5F7167","#B8B0A5","#66635D","#5C5347","#5A5048",
    "#8E867A","#A8A8AC","#8A8A8A","#4A4A4A","#8E8E92","#5A5A5A","#9A9A9A","#9E948A","#A39A8C",
    "#5C5C5C","#515154","#3A3A3A","#6B6B6B","#A3A3A3"]) tokens.set(hex, muted);
  for (const hex of ["#C9C4B8","#D8D2C8","#E0DBD2","#D7CDB8","#D7D2C5","#E5E5EA","#E0E0E5","#2A2A2A","#E3E1D8"]) tokens.set(hex, rule);
  for (const hex of ["#FFFFFF","#F0F0F0","#F4F4F6","#EEE9DD","#F1ECDB","#FBF9F4","#F1EFE8"]) tokens.set(hex, surface);
  tokens.set(preview.background, paper);
  tokens.set(preview.foreground, foreground);
  tokens.set(preview.accent, accent);
  const page = colors.background !== undefined || template.id === "editorial-brutalist" ? `
    html,body,body>.page,body>.desk,body>.outer{background:${background}!important}
    body>.page::before,body>.page::after{background:none!important}` : "";
  return html.replace(/<style>([\s\S]*?)<\/style>/i, (_, css: string) => {
    const recolored = css.replace(/((?<![-\w])color\s*:\s*)?(#[a-f\d]{6})\b/gi, (match, property, literal) => {
      const key = literal.toUpperCase();
      const replacement = tokens.get(key);
      if (!replacement) return match;
      return (property ?? "") + (property && key === preview.accent ? accentText : replacement);
    });
    return `<style>${recolored}
      ${page}
      html,body{color:${foreground}}
      .pyramid article,.hub,.lanes article.hot{color:${onAccent}}
      .contents-art span{color:${paper}}
      ${template.id === "editorial-report" ? ".lanes article.hot{color:" + foreground + "}" : ""}
      ${identityRules(template.id, theme)}
    </style>`;
  });
}

export function withStoryColors(template: TemplateDef): TemplateDef {
  if (template.category === "Diagrams") return template; // SVGs use native shape colors.
  function render<T extends { explainer: Explainer; brand?: BrandKit | null }>(
    renderer: (input: T) => Promise<string>, input: T, panelAccent?: string
  ) {
    const colors = storyColors(input.explainer, template.id);
    if (!colors) return renderer(input);
    const theme = templateColors(template, input.explainer, input.brand, panelAccent);
    // Get the original stylesheet with its canonical accent before mapping
    // each role once, including templates that usually substitute a brand.
    const original = { ...input, brand: input.brand ? { ...input.brand, color: undefined } : null };
    return renderer(original).then(html => applyColors(html, template, colors, theme));
  }
  return {
    ...template,
    renderPanel(input) {
      return render(template.renderPanel, storyColors(input.explainer, template.id)
        ? { ...input, panel: { ...input.panel, themeColor: undefined } }
        : input, input.panel.themeColor);
    },
    renderAttribution: input => render(template.renderAttribution, input),
    renderStacked: template.renderStacked ? input => render(template.renderStacked!, input) : undefined,
  };
}
