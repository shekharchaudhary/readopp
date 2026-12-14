import { EXPORT_DIMENSIONS, type ExportFormat } from "../export/dimensions";
import { renderEditableSceneHtml } from "../editor/renderSceneSvg";
import { createEditableTemplateScene } from "../editor/templateScene";
import { templateSupportsPanelLayouts } from "./panelLayouts";
import type { PanelRenderInput, TemplateDef } from "./types";

import { isCanvasOverride } from "../shared/canvasFlags";
export * from "../shared/canvasFlags";

/** Preserve the canvas author's own paper, including on a different template.
 * Older canvas SVGs didn't include the paper hint and keep their usual mat. */
export function canvasBackground(content: string, template: TemplateDef): string {
  const paper = content.slice(0, 2000).match(/<svg\b[^>]*\sdata-readopp-paper=["'](transparent|#[0-9a-f]{6})["']/i);
  return paper?.[1] ?? (template.preview.background === "transparent" ? "transparent" : "#FAF9F5");
}

function renderCanvasOverride(content: string, format: ExportFormat, background: string): string {
  const { w, h } = EXPORT_DIMENSIONS[format];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"/><style>*{box-sizing:border-box}html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${background}}body{display:grid;place-items:center}svg{display:block;width:100%;height:100%;max-width:100%;max-height:100%}</style></head><body>${content}</body></html>`;
}

/**
 * Render a panel through its chosen template unless the user has replaced
 * the complete slide in the canvas. Keeping this decision in one place makes
 * the in-app preview, PNG export, and video export agree.
 */
export async function renderPanelWithCanvasOverride(
  template: TemplateDef,
  input: PanelRenderInput
): Promise<string> {
  if (isCanvasOverride(input.panel.content)) {
    return renderCanvasOverride(input.panel.content, input.format, canvasBackground(input.panel.content, template));
  }
  // Preview, canvas, and export share this native scene for square panels.
  // Keeping one renderer prevents "looks close" drift between the chosen
  // composition and the file the user ultimately downloads.
  if (
    input.format === "square" &&
    templateSupportsPanelLayouts(template.id) &&
    input.panel.format === "svg"
  ) {
    return renderEditableSceneHtml(
      createEditableTemplateScene({
        explainer: input.explainer,
        panel: input.panel,
        panelIndex: input.panelIndex,
        totalPanels: input.totalPanels,
        template: template.id,
        brand: input.brand,
      })
    );
  }
  return template.renderPanel(input);
}
