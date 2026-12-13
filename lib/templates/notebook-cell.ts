import { number, publication } from "./publication";

export const notebookCellTemplate = publication({
  id: "notebook-cell", name: "Notebook Cell", category: "Technical",
  tagline: "A notebook with a violet input cell and a table of results.",
  audience: "Data scientists, ML researchers, applied AI writers.",
  preview: {
    background: "#FAF9FF", foreground: "#211940", accent: "#6940D9",
    sampleHeading: "Inside the training loop", fontFamily: "Menlo, Consolas, monospace",
  },
}, p => {
  const { w, h, wide, tall, copy, theme: c } = p;
  const tag = { family: 3, bold: true, color: c.accentText } as const;
  const start = wide ? 72 : 116;
  const end = h - (wide ? 70 : 98);
  const split = wide && !!copy.items.length;
  const cut = split || !copy.items.length ? end : h * .53;
  const left = wide ? 42 : 64;
  const width = split ? 525 : w - left * 2;
  const labelHeight = wide ? 66 : 90;
  const inner = cut - start - labelHeight - 36;
  const titleHeight = inner * (copy.body ? .55 : .96);
  p.circle(left + 16, start / 2, 30, c.accent);
  p.circle(left + 16, start / 2, 12, c.paper);
  p.write(copy.kicker, left + 48, 0, w - 350, start, 26, { ...tag, color: c.foreground });
  p.write(copy.folio, w - left - 180, 0, 180, start, 24, { ...tag, align: "right" });
  p.box({ x: left, y: start, w: width, h: cut - start - 15 }, c.surface, 22, c.rule, 2);
  p.block(left + 30, start + 22, 148, 42, c.accent, 8);
  p.write("In [" + copy.number + "]", left + 30, start + 22, 148, 42, 23, { ...tag, color: c.onAccent, align: "center" });
  p.write(copy.heading, left + 30, start + labelHeight, width - 60, titleHeight, tall ? 106 : 84, { bold: true });
  if (copy.body) p.write(copy.body, left + 30, start + labelHeight + titleHeight + 8, width - 60, inner - titleHeight - 10, !copy.items.length ? 50 : tall ? 44 : 32, { family: 3, color: c.muted });
  if (copy.items.length) {
    const x = split ? left + width + 38 : left;
    const y = split ? start : cut;
    const tw = w - x - left;
    p.write("Out [" + copy.number + "]", x, y, tw, labelHeight, 25, tag);
    p.rows({ x, y: y + labelHeight, w: tw, h: end - y - labelHeight }, ({ title, detail }, i, b) => {
      if (i % 2 === 0) p.block(x, b.y, tw, b.h, c.surface, 10);
      p.write(number(i + 1), x + 18, b.y, 56, b.h, 23, tag);
      const stack = split || tall;
      const th = stack && detail ? b.h * .5 : b.h;
      p.write(title, x + 84, b.y + 4, stack || !detail ? tw - 104 : 278, th - 8, tall ? 62 : 40, { bold: true });
      if (stack) p.write(detail, x + 84, b.y + th, tw - 104, b.h - th - 4, tall ? 39 : 24, { color: c.muted });
      else p.write(detail, x + 382, b.y + 6, tw - 398, b.h - 12, 27, { color: c.muted });
    });
  }
  p.write("// " + copy.source, left, end, w - left * 2, h - end, 22, tag);
});
