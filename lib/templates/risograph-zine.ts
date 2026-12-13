import { publication } from "./publication";

export const risographZineTemplate = publication({
  id: "risograph-zine", name: "Risograph Zine", category: "Bold",
  tagline: "A two-ink print with offset shapes and a halftone sun.",
  audience: "Artists, designers and independent publishers.",
  preview: { background: "#FFF3D7", foreground: "#18338F", accent: "#FA4972",
    sampleHeading: "Creative repetitions", fontFamily: "Georgia, serif" },
}, p => {
  const { w, h, wide, tall, copy, theme: c } = p;
  const mono = { family: 3 } as const;
  const top = wide ? 73 : 103;
  const end = h - 74;
  const n = copy.items.length;
  const cut = n ? h * (wide && n > 3 ? .5 : .61) : end;
  p.write("RP  /  ZINE", 54, 0, 275, top, 31, { ...mono, bold: true });
  p.write(copy.kicker, 355, 0, w - 410, top, 26, { ...mono, align: "right" });
  p.block(54, top, w - 108, 4, c.foreground);
  const space = cut - top;
  const radius = Math.min(space * .35, w * .142);
  const cx = w - 53 - radius;
  const cy = top + space * .45;
  p.circle(cx - radius * .17, cy + radius * .12, radius * 2, c.foreground);
  p.circle(cx, cy, radius * 2, c.accent);
  for (let row = -5; row <= 5; row++) {
    for (let col = -5; col <= 5; col++) {
      if (row * row + col * col <= 28) {
        p.circle(cx + col * radius / 5.8, cy + row * radius / 5.8, radius * (.08 + row * .012), c.onAccent);
      }
    }
  }
  const tw = w - 142 - radius * 2.2;
  p.write(copy.heading, 54, top + .05 * space, tw, space * (copy.body ? .52 : .85), tall ? 148 : 108, { family: 4, bold: true });
  p.write(copy.body, 54, top + .61 * space, tw, space * .34, tall ? 45 : 34);
  p.grid({ x: 54, y: cut, w: w - 122, h: end - cut - 16 }, tall ? 1 : n > 3 ? Math.ceil(n / 2) : 3, 23,
    (item, i, b) => {
      p.block(b.x + 8, b.y + 9, b.w, b.h, c.accent);
      p.box(b, c.paper, 0, c.foreground, 4);
      const pad = b.h < 130 ? 7 : 19;
      p.pair(item, { x: b.x + pad, y: b.y + pad, w: b.w - pad * 2, h: b.h - pad * 2 }, { family: 4 }, {}, tall ? 62 : 44);
    });
  p.write(copy.source, 54, end, w - 352, 74, 21, mono);
  p.write(copy.folio, w - 230, end, 176, 74, 23, { ...mono, align: "right" });
});
