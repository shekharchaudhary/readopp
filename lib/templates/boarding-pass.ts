import { number, publication } from "./publication";

export const boardingPassTemplate = publication({
  id: "boarding-pass", name: "Boarding Pass", category: "Document",
  tagline: "A ticket with numbered stops, a perforated stub and a route line.",
  audience: "Travel writers and step-by-step guides.",
  preview: { background: "#EDF6FF", foreground: "#102A48", accent: "#1348BF",
    sampleHeading: "Getting from here to there", fontFamily: "Arial, sans-serif" },
}, p => {
  const { w, h, theme: c, copy, wide, tall } = p;
  const top = wide ? 75 : 108;
  const end = h - 75;
  const stub = w - (wide ? 180 : 202);
  const width = stub - 99;
  const split = wide && !!copy.items.length;
  const cut = split || !copy.items.length ? end : h * .54;
  const mono = { family: 3, color: c.accentText } as const;
  p.block(0, 0, w, top, c.accent);
  p.write("READOPP", 48, 0, 214, top, 32, { bold: true, color: c.onAccent });
  p.write(copy.kicker, 282, 0, stub - 325, top, 25, { ...mono, color: c.onAccent, align: "right" });
  p.write("PASS", stub, 0, w - stub, top, 22, { ...mono, align: "center", color: c.onAccent });
  for (let y = top + 10; y < h - 12; y += 25) p.block(stub, y, 3, 12, c.rule);
  p.write(copy.number, stub + 12, top + 28, w - stub - 24, 128, 115, { color: c.accentText, bold: true, align: "center" });
  p.write(copy.folio, stub + 12, top + 155, w - stub - 24, 44, 22, { ...mono, align: "center" });
  // Decorative stub, unrelated to any passenger or ticket data.
  for (let i = 0; i < 25; i++) p.block(stub + 29, h - 253 + i * 8, w - stub - 58, [2, 6, 3, 4, 1][i % 5], c.foreground);
  const tw = split ? 417 : width;
  const space = cut - top;
  p.write(copy.heading, 48, top + 8, tw, space * (copy.body ? .54 : .9), tall ? 123 : 94, { bold: true });
  p.write(copy.body, 48, top + space * .6, tw, space * .34, tall ? 46 : 34, { color: c.muted });
  const x = split ? 520 : 48;
  const y = split ? top + 15 : cut;
  p.rows({ x, y, w: stub - x - 42, h: end - y }, (item, i, b) => {
    const cy = b.y + b.h / 2;
    if (i) p.block(x + 24, cy - b.h, 3, b.h, c.accent);
    p.circle(x + 25, cy, 49, c.accent);
    p.write(number(i + 1), x, b.y, 50, b.h, 20, { ...mono, align: "center", color: c.onAccent });
    p.pair(item, { ...b, x: x + 74, w: b.w - 74 }, { color: c.accentText }, {}, tall ? 56 : 39);
  });
  p.block(48, end, width, 2, c.rule);
  p.write(copy.source, 48, end, width, h - end, 21, mono);
});
