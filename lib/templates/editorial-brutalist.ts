import { publication } from "./publication";

export const editorialBrutalistTemplate = publication({
  id: "editorial-brutalist", name: "Editorial Brutalist", category: "Bold",
  tagline: "Oversized headlines, graphic arrows and a high-contrast strip of findings.",
  audience: "Founders, essayists, opinion writers.",
  preview: {
    background: "#F6F4ED", foreground: "#141412", accent: "#FF583B",
    sampleHeading: "Stop. Think. Ship.", fontFamily: "Arial, sans-serif",
  },
}, p => {
  const { w, h, wide, tall, theme: c, copy } = p;
  const heavy = { bold: true };
  const edge = wide ? 40 : 54;
  const width = w - edge * 2;
  const top = wide ? 78 : 108;
  const bottom = h - (wide ? 62 : 92);
  const count = copy.items.length;
  const cut = !count ? bottom : h * (tall ? .58 : wide && count > 3 ? .54 : .66);
  const area = cut - top;
  const size = Math.min(area * .47, wide ? 170 : 225);
  const x = w - edge - size;
  const y = top + area * .08;
  p.write(copy.kicker.toUpperCase(), edge, 0, width - 214, top, 26, heavy);
  p.write(copy.folio, w - 246, 0, 246 - edge, top, 29, { ...heavy, align: "right" });
  p.block(edge, top, width, 8, c.foreground);
  p.block(x, y, size, size, c.accent);
  const stroke = size * .115;
  p.block(x + size * .21, y + size * .19, size * .6, stroke, c.onAccent);
  p.block(x + size * .81 - stroke, y + size * .19, stroke, size * .6, c.onAccent);
  p.path([[x + size * .245, y + size * .755], [x + size * .72, y + size * .28]], c.onAccent, stroke, false);
  const titleHeight = area * (copy.body ? .56 : .87);
  p.write(copy.heading, edge, top + area * .06, width - size - 26, titleHeight, tall ? 162 : 128, heavy);
  if (copy.body) p.write(copy.body, edge, top + area * .67, width, area * .26, !count ? 58 : tall ? 52 : 37);
  if (count) p.block(0, cut, w, bottom - cut, c.accent);
  const cols = tall ? 1 : count > 3 ? Math.ceil(count / 2) : count;
  const ch = count ? (bottom - cut) / Math.ceil(count / cols) : 0;
  copy.items.forEach(({ title, detail }, i) => {
    const row = Math.floor(i / cols);
    const cw = w / Math.min(cols, count - row * cols);
    const x = (i % cols) * cw;
    const y = cut + row * ch;
    const pad = Math.min(32, ch * .14);
    if (row) p.block(x, y, cw, 3, c.onAccent);
    if (x) p.block(x, y, 3, ch, c.onAccent);
    const tw = cw - pad * 2;
    const th = ch - pad * 2;
    const ink = { color: c.onAccent };
    p.write(title, x + pad, y + pad, tw, detail ? th * .46 : th, tall ? 73 : 63, { ...heavy, ...ink });
    p.write(detail, x + pad, y + pad + th * .51, tw, th * .49, tall ? 38 : 28, ink);
  });
  p.write(copy.source, edge, bottom, width - 204, h - bottom, 23, heavy);
  p.write("READOPP", w - edge - 190, bottom, 190, h - bottom, 24, { ...heavy, align: "right" });
});
