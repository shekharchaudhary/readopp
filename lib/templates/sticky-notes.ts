import { mixColors, readableInk } from "../shared/storyColors";
import { publication } from "./publication";

export const stickyNotesTemplate = publication({
  id: "sticky-notes", name: "Sticky Notes", category: "Reader",
  tagline: "A workshop board of pinned ideas and color-coded notes.",
  audience: "Workshop facilitators, strategists and teachers.",
  preview: { background: "#F6F4EF", foreground: "#222721", accent: "#FFDF61",
    sampleHeading: "Notes from the workshop", fontFamily: "Arial, sans-serif" },
}, p => {
  const { w, h, copy, theme: c, tall, wide } = p;
  const top = wide ? 76 : 108;
  const bottom = h - 80;
  const n = copy.items.length;
  const split = wide && n > 0;
  const cut = split || !n ? bottom : h * .51;
  const tw = split ? 450 : w - 108;
  const space = cut - top;
  p.write(copy.kicker, 54, 0, w - 302, top, 28, { bold: true });
  p.write(copy.folio, w - 244, 0, 190, top, 23, { family: 3, align: "right" });
  p.block(62, top + 9, tw, space, c.rule);
  p.block(54, top, tw, space, c.accent);
  p.block(54 + tw / 2 - 83, top - 14, 166, 37, mixColors(c.accent, c.paper, .68));
  const inner = space - 65;
  p.write(copy.heading, 83, top + 34, tw - 58, inner * (copy.body ? .6 : 1), tall ? 138 : 88,
    { bold: true, color: c.onAccent });
  p.write(copy.body, 83, top + 36 + inner * .63, tw - 58, inner * .37, tall ? 48 : 32, { color: c.onAccent });
  const x = split ? 541 : 54;
  const y = split ? top : cut + 32;
  const colors = ["#ACE4CA", "#FFC3AF", "#C5C7FF"];
  const cols = tall || split ? (n > 3 ? 2 : 1) : n > 3 ? Math.ceil(n / 2) : 3;
  p.grid({ x, y, w: w - 54 - x, h: bottom - y }, cols, 22, (item, i, b) => {
    const fill = mixColors(colors[i % 3], c.accent, .18);
    const ink = { color: readableInk(fill, c.foreground) };
    p.block(b.x + 6, b.y + 7, b.w, b.h, c.rule);
    p.block(b.x, b.y, b.w, b.h, fill);
    p.circle(b.x + b.w / 2, b.y + 13, 15, ink.color);
    p.pair(item, { x: b.x + 17, y: b.y + 21, w: b.w - 34, h: b.h - 30 }, ink, ink, tall ? 60 : 42);
  });
  p.write(copy.source, 54, bottom + 6, w - 326, 74, 22, { color: c.muted });
  p.write("Readopp", w - 230, bottom + 6, 176, 74, 24, { bold: true, align: "right" });
});
