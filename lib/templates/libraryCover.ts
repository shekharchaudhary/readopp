import type { BrandKit, Explainer } from "../shared/schemas";
import { isCanvasOverride, renderPanelWithCanvasOverride } from "./canvasOverride";
import { getTemplate } from "./registry";

// The library can include 48 stories in a single server response.
const MAX_INLINE_COVER_BYTES = 48 * 1024;

// Render from the rows already loaded for the library. Large canvas documents
// can be megabytes each, so let the browser request those individually on demand.
export async function renderLibraryCover(story: Explainer, brand: BrandKit | null) {
  const panel = story.panels[0];
  if (!panel) return null;
  try {
    const template = getTemplate(story.template);
    const label = isCanvasOverride(panel.content) ? "Custom canvas" : template.name;
    const html = await renderPanelWithCanvasOverride(template, {
      explainer: story, panel, panelIndex: 1, totalPanels: story.panels.length,
      format: "square", brand,
    });
    if (Buffer.byteLength(html) > MAX_INLINE_COVER_BYTES) {
      const version = encodeURIComponent(`${story.updatedAt ?? story.createdAt}-${brand?.updatedAt ?? ""}`);
      const src = `/api/explainers/${encodeURIComponent(story.id)}/panels/${encodeURIComponent(panel.sectionId)}/template-html?format=square&v=${version}`;
      return { label, src };
    }
    return { label, srcDoc: html };
  } catch {
    // One unrenderable cover should never prevent opening the rest of the library.
    console.warn("Unable to render library cover", story.id, story.template);
    return null;
  }
}
