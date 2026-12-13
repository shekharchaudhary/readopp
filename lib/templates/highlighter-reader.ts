import { publication } from "./publication";

export const highlighterReaderTemplate = publication({
  id: "highlighter-reader", name: "Highlighter Reader", category: "Reader",
  tagline: "A serif reading page with highlighted findings and margin annotations.",
  audience: "Knowledge workers, students, readers.",
  preview: {
    background: "#FCFBF5", foreground: "#242218", accent: "#FFE35A",
    sampleHeading: "Three ideas worth highlighting", fontFamily: "Georgia, serif",
  },
}, p => {
  const { copy, w, h, wide, tall, theme: c } = p;
  const serif = { family: 4 } as const;
  const split = wide && !!copy.items.length;
  const left = wide ? 50 : 76;
  const width = w - left * 2;
  const top = wide ? 86 : 128;
  const bottom = h - (wide ? 74 : 108);
  const cut = !copy.items.length || split ? bottom : h * .56;
  const tw = split ? 485 : width;
  const area = cut - top;
  const th = area * (copy.body ? .56 : .9);
  p.block(left, top * .5 - 21, 14, 42, c.accent);
  p.block(left + 21, top * .5 - 21, 14, 42, c.accent);
  p.write(copy.kicker, left + 54, 0, width - 255, top, 28, { ...serif, bold: true });
  p.write(copy.folio, w - left - 172, 0, 172, top, 24, { family: 3, align: "right" });
  p.block(left, top, width, 2, c.foreground);
  p.write(copy.heading, left, top + area * .04, tw, th, tall ? 154 : 118, serif);
  if (copy.body) {
    const y = top + th + area * .1;
    p.block(left, y, 10, area * .23, c.accent);
    p.write(copy.body, left + 34, y - area * .035, tw - 34, area * .3, !copy.items.length ? 54 : tall ? 51 : 33, { color: c.muted });
  }

  const x = split ? 596 : left;
  const y = split ? top : cut;
  p.rows({ x, y, w: w - x - left, h: bottom - y }, ({ title, detail }, i, b) => {
    if (!split || i) p.block(x, b.y, b.w, 2, c.rule);
    const stack = tall || split;
    const markHeight = Math.min(tall ? 100 : 76, b.h * (stack && detail ? .46 : .74));
    const markWidth = Math.min(detail && !stack ? 317 : b.w, Math.max(154, title.length * markHeight * .34 + 50));
    const center = b.y + b.h * (stack && detail ? .32 : .5);
    p.block(x - 5, center - markHeight / 2, markWidth + 10, markHeight, c.accent);
    p.write(title, x + 6, center - markHeight / 2, markWidth - 12, markHeight, tall ? 68 : 48,
      { ...serif, bold: true, color: c.onAccent, align: "center" });
    if (stack) p.write(detail, x, b.y + b.h * .56, b.w, b.h * .4, tall ? 44 : 25, serif);
    else p.write(detail, x + 362, b.y + 6, b.w - 362, b.h - 12, 33, serif);
  });
  p.block(left, bottom, width, 2, c.foreground);
  p.write(copy.source, left, bottom, width - 162, h - bottom, 23, { color: c.muted });
  p.write("Readopp", w - left - 150, bottom, 150, h - bottom, 30, { ...serif, bold: true, align: "right" });
});
