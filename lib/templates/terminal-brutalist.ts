import { number, publication } from "./publication";

export const terminalBrutalistTemplate = publication({
  id: "terminal-brutalist", name: "Terminal Brutalist", category: "Technical",
  tagline: "A night-mode console with a bright prompt and numbered results.",
  audience: "Engineers, devtools founders, infrastructure writers.",
  preview: {
    background: "#101513", foreground: "#F0F6ED", accent: "#BDFF63",
    sampleHeading: "Shipping the orchestrator", fontFamily: "Menlo, Consolas, monospace",
  },
}, p => {
  const { w, h, wide, tall, copy, theme: c } = p;
  const mono = { family: 3 } as const;
  const green = { ...mono, color: c.accentText, bold: true };
  const split = wide && copy.items.length > 0;
  const end = split ? 586 : w - 56;
  const bottom = h - (wide ? 78 : 98);
  const cut = split || !copy.items.length ? bottom : h * .54;
  p.write(">_", 56, 28, 86, 56, 46, green);
  p.write(copy.kicker, 150, 28, w - 405, 56, 25, mono);
  for (let i = 0; i < 8; i++) p.block(w - 226 + i * 22, 46, 14, 23, i < copy.progress * 8 ? c.accent : c.rule);
  p.block(56, 104, w - 112, 2, c.rule);
  const titleHeight = (cut - 145) * (copy.body ? .63 : 1);
  p.write(copy.heading, 56, 122, end - 56, titleHeight, tall ? 125 : 100, { ...mono, bold: true });
  if (copy.body) {
    p.write(copy.body, 56, 134 + titleHeight, end - 56, cut - 149 - titleHeight, !copy.items.length ? 56 : tall ? 48 : 34, { ...mono, color: c.muted });
  }
  if (split) p.block(626, 132, 2, bottom - 154, c.rule);
  const x = split ? 662 : 56;
  const start = split ? 132 : cut;
  p.rows({ x, y: start, w: w - x - 56, h: bottom - start }, ({ title, detail }, i, b) => {
    if (!split || i) p.block(x, b.y, b.w, 2, c.rule);
    const size = Math.min(tall ? 74 : 51, b.h * .4);
    p.write("[" + number(i + 1) + "]", x, b.y, 86, b.h, 29, green);
    const stacked = split || tall;
    const tw = stacked ? b.w - 102 : 328;
    const th = stacked && detail ? b.h * (b.h < 90 ? .42 : .53) : b.h;
    p.write(title, x + 102, b.y + 6, detail ? tw : b.w - 102, th - 12, size, green);
    if (stacked) p.write(detail, x + 102, b.y + th, tw, b.h - th - 6, tall ? 37 : 23, mono);
    else p.write(detail, x + 458, b.y + 8, b.w - 458, b.h - 16, 27, mono);
  });
  p.block(56, bottom, w - 112, 2, c.rule);
  p.block(56, bottom + 26, 16, 27, c.accent);
  p.write(copy.source, 90, bottom + 8, w - 350, 62, 23, { ...mono, color: c.muted });
  p.write(copy.folio, w - 230, bottom + 8, 174, 62, 24, { ...green, align: "right" });
});
