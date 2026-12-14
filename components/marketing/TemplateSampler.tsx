import type { Explainer, RenderedPanel } from "@/lib/shared/schemas";
import { colorDiagramSvg } from "@/lib/templates/diagramDrawing";
import { magazineCoverTemplate } from "@/lib/templates/magazine-cover";
import { stickyNotesTemplate } from "@/lib/templates/sticky-notes";
import { risographZineTemplate } from "@/lib/templates/risograph-zine";
import { boardingPassTemplate } from "@/lib/templates/boarding-pass";
import { terminalBrutalistTemplate } from "@/lib/templates/terminal-brutalist";
import { highlighterReaderTemplate } from "@/lib/templates/highlighter-reader";
import { TemplateShelf } from "./TemplateShelf";

const templates = [risographZineTemplate, magazineCoverTemplate, stickyNotesTemplate,
  boardingPassTemplate, terminalBrutalistTemplate, highlighterReaderTemplate];

const panel: RenderedPanel = {
  sectionId: "attention", format: "svg", content: "", validated: true, edited: false, fallback: false,
  heading: "The art of paying attention.",
  caption: "A three-step ritual for remembering what you read.",
  copyOverrides: {
    kicker: "Field notes",
    items: [
      { title: "Before", detail: "Pick one question." },
      { title: "During", detail: "Put your phone away." },
      { title: "After", detail: "Explain it in your own words." },
    ],
  },
};

const explainer: Explainer = {
  id: "sample", jobId: "sample", url: "upload://Reading notes.md", title: panel.heading, summary: panel.caption,
  audienceLevel: "general", publishingGoal: "teach", voiceProfileId: "clear_expert",
  panels: [panel], createdAt: "2026-12-13T00:00:00Z",
};

// Render this fixed example on the server with the editor's native template geometry.
export function TemplateSampler() {
  const designs = templates.map(template => {
    const shapes = template.drawPanel!({ explainer, panel, panelIndex: 1, totalPanels: 1, format: "square" });
    return {
      name: template.name,
      background: template.preview.background,
      src: "data:image/svg+xml," + encodeURIComponent(colorDiagramSvg(shapes, 1080, 1080, panel.heading)),
    };
  });
  return <TemplateShelf designs={designs} />;
}
