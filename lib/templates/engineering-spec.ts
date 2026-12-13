import { number, publication } from "./publication";

export const engineeringSpecTemplate = publication({
  id: "engineering-spec", name: "Engineering Spec", category: "Technical",
  tagline: "A measured grid with cobalt registration marks and modular specifications.",
  audience: "Engineers, technical writers, product teams.",
  preview: {
    background: "#F3F7FF", foreground: "#0A1D41", accent: "#204EED",
    sampleHeading: "Stream resumption", fontFamily: "Arial, sans-serif",
  },
}, p => {
  const { w, h, wide, tall, theme: c, copy } = p;
  const label = { family: 3, bold: true, color: c.accentText } as const;
  const count = copy.items.length;
  const bottom = h - (wide ? 70 : 102);
  const top = wide ? 82 : 125;
  const cut = !count ? bottom : h * (tall ? .46 : wide ? (count > 3 ? .48 : .56) : .57);
  const width = w - 124;
  p.block(62, top, width, 3, c.accent);
  for (let i = 0; i < 4; i++) p.block(62 + i * 13, top * .45 - 15, 8, 30, c.accent);
  p.write(copy.kicker, 136, 0, w - 402, top * .9, 25, label);
  p.write(copy.folio, w - 252, 0, 190, top * .9, 25, { ...label, align: "right" });
  const area = cut - top;
  const split = wide && copy.body;
  const titleHeight = area * (split || !copy.body ? .86 : .55);
  p.write(copy.heading, 62, top + area * .06, split ? width * .57 : width, titleHeight, tall ? 148 : 110, { bold: true });
  if (split) p.write(copy.body, 62 + width * .62, top + 16, width * .38, area - 32, 30, { color: c.muted });
  else if (copy.body) p.write(copy.body, 62, top + titleHeight + area * .09, width, area * .26, !count ? 62 : tall ? 48 : 36, { color: c.muted });

  const columns = tall ? 1 : count > 3 ? Math.ceil(count / 2) : count;
  const rows = count ? Math.ceil(count / columns) : 0;
  const cross = (x: number, y: number) => {
    p.block(x - 10, y - 2, 20, 4, c.accent);
    p.block(x - 2, y - 10, 4, 20, c.accent);
  };
  copy.items.forEach(({ title, detail }, i) => {
    const row = Math.floor(i / columns);
    const cw = width / Math.min(columns, count - row * columns);
    const ch = (bottom - cut) / rows;
    const x = 62 + (i % columns) * cw;
    const y = cut + row * ch;
    p.box({ x, y, w: cw, h: ch }, "transparent", 0, c.rule, 2);
    const padding = Math.min(26, ch * .08);
    const numberSize = Math.min(42, ch * .26);
    p.block(x + padding, y + padding, numberSize, numberSize, c.accent);
    p.write(number(i + 1), x + padding, y + padding, numberSize, numberSize, numberSize * .45,
      { ...label, align: "center", color: c.onAccent });
    const inline = tall || ch < 175;
    const tx = x + padding + (inline ? numberSize + 15 : 0);
    const ty = y + padding + (inline ? 0 : numberSize + 4);
    const th = y + ch - padding - ty;
    const tw = x + cw - padding - tx;
    p.write(title, tx, ty, tw, th * (detail ? .5 : 1), tall ? 78 : 43, { color: c.accentText, bold: true });
    p.write(detail, tx, ty + th * .5, tw, th * .5, tall ? 41 : 27);
    cross(x, y);
    cross(x + cw, y);
  });
  p.block(62, bottom, width, 2, c.rule);
  cross(62, bottom);
  cross(w - 62, bottom);
  p.write(copy.source, 62, bottom, width - 200, h - bottom, 22, { family: 3 });
  p.write("READOPP", w - 228, bottom, 166, h - bottom, 23, { ...label, align: "right" });
});
