import { escapeXml } from "../render/system/panelChrome";
import { fitText } from "../render/system/typography";

export const INK = "#13161B";
export const MUTED = "#4D5661";
export const LINE_HEIGHT = 1.19;
export type Point = [number, number];
export type Bounds = { x: number; y: number; w: number; h: number };
export type DiagramShape =
  | (Bounds & { type: "image"; fileId: string; dataURL: string; opacity: number;
      crop: { x: number; y: number; width: number; height: number; naturalWidth: number; naturalHeight: number } })
  | (Bounds & { type: "box" | "circle"; fill: string; stroke: string; radius: number; weight: number })
  | (Bounds & { type: "text"; family?: 2 | 3 | 4 | 5; original: string; lines: string[]; size: number; bold: boolean; color: string; align: "center" | "left" | "right" })
  | { type: "arrow" | "line"; points: Point[]; color: string; weight: number; curved: boolean };

export function inset(b: Bounds, x: number, y = x): Bounds {
  return { x: b.x + x, y: b.y + y, w: b.w - 2 * x, h: b.h - 2 * y };
}

/** The same primitives become native Excalidraw elements and standalone SVGs. */
export class DiagramDrawing {
  constructor(readonly ink = INK) {}
  shapes: DiagramShape[] = [];

  box(b: Bounds, fill: string, radius = 16, stroke = this.ink, weight = 2.5) {
    this.shapes.push({ type: "box", ...b, fill, stroke, radius, weight });
  }

  circle(cx: number, cy: number, diameter: number, fill: string) {
    this.shapes.push({
      type: "circle", x: cx - diameter / 2, y: cy - diameter / 2, w: diameter, h: diameter,
      fill, radius: diameter / 2, stroke: "transparent", weight: 0,
    });
  }

  label(original: string, bounds: Bounds, maxSize: number, options: {
    widthScale?: number; family?: 2 | 3 | 4 | 5; bold?: boolean; align?: "left" | "center" | "right"; color?: string;
  } = {}) {
    if (!original.trim()) return;
    const { family, bold = false, align = "center", color = this.ink } = options;
    const widthFactor = family === 5 ? .76 : family === 3 ? .97 : family === 4 ? (bold ? .77 : .87) : bold ? .91 : .96;
    const { lines, size } = fitText(original, {
      family: family === 3 ? "mono" : family === 4 ? "serif" : "sans",
      width: bounds.w * widthFactor * (options.widthScale ?? 1),
      height: bounds.h, lineHeight: LINE_HEIGHT,
      minSize: Math.min(12, maxSize, bounds.h / LINE_HEIGHT - .1), maxSize,
    });
    const height = lines.length * size * LINE_HEIGHT;
    this.shapes.push({
      type: "text", ...bounds, y: bounds.y + (bounds.h - height) / 2, h: height,
      original, lines, size, color, align, bold, family,
    });
  }

  path(points: Point[], color = this.ink, weight = 2.3, arrow = true, curved = false) {
    this.shapes.push({ type: arrow ? "arrow" : "line", points, color, weight, curved });
  }
}

function connector(shape: Extract<DiagramShape, { points: Point[] }>): string {
  const { points, color, weight } = shape;
  const [x, y] = points[points.length - 1];
  const [px, py] = points[points.length - 2];
  const angle = Math.atan2(y - py, x - px) * 180 / Math.PI;
  const length = weight * 5;
  const command = shape.curved ? "Q" : "L";
  const path = `M${points[0]} ${command}${points.slice(1).join(" ")}`;
  // Inline heads avoid cross-document marker references when several samples share a page.
  const head = shape.type === "arrow"
    ? `<path transform="translate(${x} ${y}) rotate(${angle})" d="M1 0 L-${length} -${length / 2} v${length} Z" fill="${color}"/>`
    : "";
  return `<path d="${path}" stroke="${color}" stroke-width="${weight}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>${head}`;
}

export function colorDiagramSvg(shapes: DiagramShape[], w: number, h: number, heading?: string): string {
  const body = shapes.map(shape => {
    if ("points" in shape) return connector(shape);
    if (shape.type === "image") {
      const { x, y, w, h, crop, dataURL, opacity } = shape;
      return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${crop.x} ${crop.y} ${crop.width} ${crop.height}" overflow="hidden" opacity="${opacity}"><image width="${crop.naturalWidth}" height="${crop.naturalHeight}" href="${dataURL}"/></svg>`;
    }
    if (shape.type === "text") {
      const anchor = shape.align === "center" ? "middle" : shape.align === "right" ? "end" : "start";
      const x = shape.x + (anchor === "middle" ? shape.w / 2 : anchor === "end" ? shape.w : 0);
      const lines = shape.lines.map((line, i) => {
        const baseline = shape.y + shape.size * (.94 + i * LINE_HEIGHT);
        return `<tspan x="${x}" y="${baseline}">${escapeXml(line)}</tspan>`;
      }).join("");
      const font = shape.family === 5 ? ' font-family="Excalifont, cursive"'
        : shape.family === 3 ? ' font-family="Menlo, Consolas, monospace"'
        : shape.family === 4 ? ' font-family="Georgia, serif"' : "";
      return `<text${font} text-anchor="${anchor}" font-size="${shape.size}" font-weight="${shape.bold ? 700 : 400}" fill="${shape.color}">${lines}</text>`;
    }
    const { x, y, w, h, radius, fill, stroke, weight } = shape;
    if (fill === "transparent" && stroke === "transparent") return "";
    if (shape.type === "circle") return `<circle cx="${x + radius}" cy="${y + radius}" r="${radius}" fill="${fill}"/>`;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${weight}"/>`;
  }).join("");
  const title = shapes.find(shape => shape.type === "text" && shape.bold && shape.size > 25);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Arial, Helvetica, sans-serif" role="img"><title>${escapeXml(heading ?? (title?.type === "text" ? title.original : "Diagram"))}</title>${body}</svg>`;
}
