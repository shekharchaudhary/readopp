import { publication } from "./publication";

export const tabloidSplashTemplate = publication({
  id: "tabloid-splash", name: "Tabloid Splash", category: "Bold",
  tagline: "A red-top front page with bold headlines and tightly set news columns.",
  audience: "Commentators, newsletter editors and reporters.",
  preview: { background: "#FFFEF9", foreground: "#141211", accent: "#D62A21",
    sampleHeading: "The story behind the numbers", fontFamily: "Arial, sans-serif" },
}, p => {
  const { w, h, wide, tall, copy, theme: c } = p;
  const top = wide ? 88 : 140;
  const end = h - 70;
  const n = copy.items.length;
  const cut = !n ? end : h * (wide && n > 3 ? .49 : .59);
  const width = w - 90;
  const space = cut - top;
  p.block(45, 21, 372, top - 30, c.accent);
  p.write("READOPP", 53, 21, 356, top - 30, 69, { align: "center", bold: true, color: c.onAccent });
  p.write(copy.kicker, 448, 21, w - 493, top - 30, 35, { bold: true, align: "right" });
  p.block(45, top, width, 7, c.foreground);
  p.write(copy.heading, 45, top + space * .07, width, space * (copy.body ? .54 : .85), tall ? 190 : 138, { bold: true });
  p.write(copy.body, 45, top + space * .65, width, space * .3, tall ? 58 : 42, { family: 4 });
  p.grid({ x: 45, y: cut, w: width, h: end - cut - 10 }, tall ? 1 : n > 3 ? Math.ceil(n / 2) : 3, 14,
    (item, i, b) => {
      p.block(b.x, b.y, b.w, 7, c.accent);
      if (tall) {
        p.write(item.title, b.x, b.y + 12, item.detail ? b.w * .41 : b.w, b.h - 14, 68, { bold: true, color: c.accentText });
        p.write(item.detail, b.x + b.w * .45, b.y + 12, b.w * .55, b.h - 14, 40, { family: 4 });
      } else {
        p.pair(item, { ...b, y: b.y + 8, h: b.h - 8 }, { color: c.accentText }, { family: 4 }, 54);
      }
    });
  p.block(45, end, width, 5, c.foreground);
  p.write(copy.source, 45, end, width - 200, 70, 22, { bold: true });
  p.write(copy.folio, w - 228, end, 183, 70, 23, { align: "right", bold: true });
});
