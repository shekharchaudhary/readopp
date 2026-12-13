import { mixColors } from "../shared/storyColors";
import { publication } from "./publication";

export const kindleHighlightTemplate = publication({
  id: "kindle-highlight", name: "Kindle Highlight", category: "Reader",
  tagline: "A bookmarked reading page with a marked passage and quiet annotations.",
  audience: "Book reviewers, readers and teachers.",
  preview: { background: "#F7F3E9", foreground: "#312B23", accent: "#E8A840",
    sampleHeading: "In the margins", fontFamily: "Georgia, serif" },
}, p => {
  const { w, h, copy, theme: c, tall, wide } = p;
  const serif = { family: 4 } as const;
  const split = wide && !!copy.items.length;
  const tw = split ? 473 : w - 152;
  const end = h - 84;
  const top = wide ? 83 : 131;
  const cut = split || !copy.items.length ? end : h * .52;
  p.write(copy.kicker, 76, 0, w - 295, top, 24, { ...serif, color: c.muted });
  p.block(w - 129, 0, 53, top - 17, c.accent);
  p.block(76, top, w - 152, 2, c.rule);
  const space = cut - top;
  p.write(copy.heading, 76, top + .04 * space, tw, (copy.body ? .47 : .9) * space, tall ? 134 : 98, serif);
  if (copy.body) {
    p.block(76, top + .56 * space, tw, space * .39, mixColors(c.paper, c.accent, .27));
    p.block(76, top + .56 * space, 7, space * .39, c.accent);
    p.write(copy.body, 98, top + space * .57, tw - 44, space * .37, tall ? 53 : 40, serif);
  }
  const x = split ? 614 : 76;
  const y = split ? top + 12 : cut;
  p.rows({ x, y, w: w - 76 - x, h: end - y }, ({ title, detail }, i, b) => {
    if (i) p.block(x, b.y, b.w, 2, c.rule);
    p.circle(x + 8, b.y + b.h / 2, 15, c.accent);
    const tw = b.w - 44;
    p.write(title, x + 36, b.y + 5, detail ? tw * .36 : tw, b.h - 10, tall ? 53 : 41, { ...serif, bold: true });
    p.write(detail, x + 36 + tw * .39, b.y + 5, tw * .61, b.h - 10, tall ? 39 : 29, { ...serif, color: c.muted });
  });
  p.block(76, end, w - 152, 4, c.rule);
  p.block(76, end, (w - 152) * copy.progress, 4, c.accent);
  p.write(copy.source, 76, end, w - 354, 84, 22, serif);
  p.write(copy.folio, w - 254, end, 178, 84, 22, { align: "right" });
});
