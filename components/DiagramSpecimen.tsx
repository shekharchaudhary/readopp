import { diagramFor, type ColorDiagramId, type DiagramLayout } from "@/lib/shared/diagramPalettes";
import type { RenderedPanel } from "@/lib/shared/schemas";
import type { StoryColors } from "@/lib/shared/storyColors";
import { colorDiagramShapes, colorDiagramSvg } from "@/lib/templates/color-diagrams";

const stages = [
  { id: "collect", group: "01 / Source", label: "Gather", subtitle: "Reading notes · Source links" },
  { id: "verify", group: "02 / Evidence", label: "Verify", subtitle: "Check claims · Compare sources", role: "highlight" },
  { id: "design", group: "03 / Design", label: "Illustrate", subtitle: "Sketch the flow · Label each step" },
  { id: "publish", group: "04 / Release", label: "Publish", subtitle: "Review the draft · Export the story" },
] as const;

const examples: Record<DiagramLayout, [string, string]> = {
  "color-roadmap": ["From reading notes to a visual story", "A four-stage guide to turning a useful idea into a diagram people can follow."],
  "process-flow": ["How a draft takes shape", "Each pass produces a new draft for the next round of editing."],
  "focus-callout": ["Check the evidence before you draw", "Compare each claim with its original source. Keep the link beside your notes so you can find it again."],
};

export function DiagramSpecimen({ id, wide = false, colors }: { id: ColorDiagramId; wide?: boolean; colors?: StoryColors }) {
  const layout = diagramFor(id)!.layout;
  const [heading, caption] = examples[layout];
  const drafts = ["Reading notes", "Rough outline", "First draft", "Edited draft", "Final story"];
  const nodes = layout === "process-flow"
    ? stages.map(({ id }, i) => ({ id, group: ["Outline", "Write", "Edit", "Proofread"][i], label: drafts[i], subtitle: drafts[i + 1] }))
    : [...stages];
  const panel: RenderedPanel = {
    storyColors: colors,
    sectionId: "example", heading, caption, format: "svg", content: "", validated: true, fallback: false, edited: false,
    plan: {
      sectionId: "example", caption, visualType: "flowchart", narrativeReason: "",
      nodes, edges: nodes.slice(1).map((node, i) => ({ from: nodes[i].id, to: node.id })),
    },
  };
  const [w, h] = wide ? [1200, 627] : [1080, 1080];
  const svg = colorDiagramSvg(colorDiagramShapes(panel, id, w, h), w, h);
  return <div className={colors ? "panel-svg-wrap color-preview-grid" : "panel-svg-wrap dark:bg-white"} dangerouslySetInnerHTML={{ __html: svg }} />;
}
