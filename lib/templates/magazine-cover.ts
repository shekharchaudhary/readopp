import { publication } from "./publication";

export const magazineCoverTemplate = publication({
  id: "magazine-cover", name: "Magazine Cover", category: "Editorial",
  tagline: "A midnight cover with a brass masthead and column teasers.",
  audience: "Writers, editors and brand storytellers.",
  preview: { background: "#111725", foreground: "#FFF8E9", accent: "#F5BB63",
    sampleHeading: "A closer look at attention", fontFamily: "Georgia, serif" },
}, p => {
  const { w, h, theme: c, copy, wide, tall } = p;
  const top = wide ? 89 : 152;
  const bottom = h - (wide ? 58 : 92);
  const n = copy.items.length;
  const cut = n ? h * (wide && n > 3 ? .49 : .6) : bottom;
  const serif = { family: 4 } as const;
  p.write("Readopp", 52, 0, 530, top, tall ? 120 : 100, { ...serif, color: c.accentText, bold: true });
  p.write(copy.kicker, 600, 0, w - 652, top, 27, { align: "right", ...serif });
  p.block(52, top, w - 104, 3, c.accent);
  const space = cut - top;
  const split = wide && !!copy.body;
  const th = split || !copy.body ? .9 : .6;
  p.write(copy.heading, 52, top + .05 * space, split ? 627 : w - 104, th * space, tall ? 164 : 112,
    { ...serif, bold: true, align: wide ? "left" : "center" });
  if (split) p.write(copy.body, 737, top + 12, w - 789, space - 24, 31, { color: c.muted });
  else p.write(copy.body, 90, top + space * .67, w - 180, space * .26, tall ? 49 : 34, { align: "center" });
  p.grid({ x: 52, y: cut, w: w - 104, h: bottom - cut }, tall ? 1 : n > 3 ? Math.ceil(n / 2) : 3, 18,
    (item, i, b) => {
      p.block(b.x, b.y, b.w, 3, c.accent);
      p.pair(item, { ...b, y: b.y + 6, h: b.h - 9 }, { ...serif, color: c.accentText }, {}, tall ? 68 : 45);
    });
  p.block(52, bottom, w - 104, 1, c.rule);
  p.write(copy.source, 52, bottom, w - 382, h - bottom, 21);
  p.write(copy.folio.replace(/\s/g, "").replace(/\b0/g, ""), w - 282, bottom, 230, h - bottom, 24, { family: 3, align: "right", color: c.accentText });
});
