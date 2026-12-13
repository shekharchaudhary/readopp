import { number, publication } from "./publication";

export const indexCardTemplate = publication({
  id: "index-card", name: "Index Card", category: "Document",
  tagline: "Warm ruled paper with numbered notes and a red margin.",
  audience: "Researchers, readers, personal knowledge collectors.",
  preview: {
    background: "#FFF7DF", foreground: "#202B3D", accent: "#C0392A",
    sampleHeading: "On focused reading", fontFamily: "Georgia, serif",
  },
}, p => {
  const { copy, w, h, wide, tall, theme: c } = p;
  const red = { color: c.accentText, family: 3, bold: true } as const;
  const left = 138;
  const width = w - left - 58;
  const top = wide ? 85 : 132;
  const end = h - (wide ? 76 : 102);
  const cut = !copy.items.length ? end : wide ? h * .53 : h * .55;
  const inner = cut - top;
  p.block(103, 0, 2, h, c.accent);
  p.block(110, 0, 2, h, c.accent);
  p.circle(53, top / 2, 32, c.rule);
  p.circle(53, top / 2 + 2, 25, c.paper);
  p.write(copy.kicker, left, 0, width - 210, top, 28, red);
  p.block(w - 236, 0, 178, top * .78, c.accent, 6);
  p.write(copy.folio, w - 236, 0, 178, top * .78, 26, { ...red, align: "center", color: c.onAccent });
  p.block(0, top, w, 3, c.accent);
  const titleHeight = inner * (copy.body ? .53 : .87);
  p.write(copy.heading, left, top + inner * .05, width, titleHeight, tall ? 137 : 100, { family: 4, bold: true });
  if (copy.body) p.write(copy.body, left, top + titleHeight + inner * .08, width, inner * .33, !copy.items.length ? 64 : tall ? 52 : 35, { family: 4 });
  p.rows({ x: left, y: cut, w: width, h: end - cut }, ({ title, detail }, i, b) => {
    p.block(0, b.y, w, 2, c.rule);
    p.write(number(i + 1), 12, b.y, 78, b.h, 30, { ...red, align: "center" });
    const stack = tall && !!detail;
    p.write(title, left, b.y + 4, stack || !detail ? width : width * .35,
      (stack ? b.h * .5 : b.h) - 8, tall ? 70 : 46, { family: 4, bold: true });
    if (stack) p.write(detail, left, b.y + b.h * .5, width, b.h * .5 - 4, 44, { family: 4 });
    else p.write(detail, left + width * .39, b.y + 4, width * .61, b.h - 8, 32, { family: 4 });
  });
  p.block(0, end, w, 2, c.rule);
  p.write(copy.source, left, end, width - 170, h - end, 23, { family: 3, color: c.muted });
  p.write("readopp", w - 210, end, 152, h - end, 27, { ...red, align: "right" });
});
