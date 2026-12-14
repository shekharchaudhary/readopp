import type { Explainer, TemplateId } from "../shared/schemas";
import type { StoryColors } from "../shared/storyColors";
import { clearCanvasOverride, isCanvasOverride } from "./canvasOverride";

// The chooser and the saved copy must start from the same panel data. Only
// fully custom stories need this path. Mixed stories keep their custom panels.
export function designCopy(story: Explainer, template: TemplateId, colors?: StoryColors): Explainer {
  return {
    ...story,
    template,
    panels: story.panels.map(panel => ({
      ...panel,
      content: clearCanvasOverride(panel.content),
      layoutVariant: undefined,
      themeColor: undefined,
      storyColors: colors,
    })),
  };
}

export function allCanvas(story: Explainer) {
  return story.panels.length > 0 && story.panels.every(panel => isCanvasOverride(panel.content));
}
