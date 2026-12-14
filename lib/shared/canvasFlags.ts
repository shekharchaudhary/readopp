const CANVAS_OVERRIDE_ATTRIBUTE = "data-readopp-canvas-override";

/** True when a panel contains a complete slide authored in the canvas. */
export function isCanvasOverride(content: string | null | undefined): boolean {
  return Boolean(
    content &&
      new RegExp(`${CANVAS_OVERRIDE_ATTRIBUTE}=["']true["']`, "i").test(
        content.slice(0, 2_000)
      )
  );
}

/** Mark Excalidraw's exported SVG as a complete-slide override. */
export function markCanvasOverride(svg: string): string {
  if (isCanvasOverride(svg)) return svg;
  return svg.replace(
    /<svg\b/i,
    `<svg ${CANVAS_OVERRIDE_ATTRIBUTE}="true"`
  );
}

/** Return a canvas SVG to template-managed mode without discarding its data. */
export function clearCanvasOverride(svg: string): string {
  return svg.replace(
    new RegExp(`\\s+${CANVAS_OVERRIDE_ATTRIBUTE}=["']true["']`, "i"),
    ""
  );
}
