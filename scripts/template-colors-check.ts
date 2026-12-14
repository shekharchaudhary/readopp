import assert from "node:assert/strict";
import { canvasSeedVersion } from "../lib/editor/canvasSeed";
import { createEditableTemplateScene } from "../lib/editor/templateScene";
import { buildVideoHtml } from "../lib/export/buildVideoHtml";
import { diagramFor, DIAGRAM_PALETTES } from "../lib/shared/diagramPalettes";
import { ExplainerSchema, type Explainer, type RenderedPanel } from "../lib/shared/schemas";
import {
  contrastRatio, designSuggestions, paletteTheme, readableInk, resolveColors, setPanelColors, storyColors, StoryColorsSchema, type StoryColors,
} from "../lib/shared/storyColors";
import { markCanvasOverride, renderPanelWithCanvasOverride } from "../lib/templates/canvasOverride";
import { renderLibraryCover } from "../lib/templates/libraryCover";
import { getTemplate, listAvailableTemplates } from "../lib/templates/registry";
import { templateColors } from "../lib/templates/templateColors";

const panel: RenderedPanel = {
  sectionId: "guide", heading: "How an idea becomes a story", caption: "Review the evidence before you publish.",
  format: "svg", content: '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#1A1A1A"/></svg>',
  validated: true, fallback: false, edited: false,
  plan: {
    sectionId: "guide", visualType: "framework", caption: "Build with evidence.", narrativeReason: "Explain the steps.",
    framework: { label: "Our process", steps: ["Collect", "Review", "Draft", "Publish"].map(name => ({ name, description: "Read your notes." })) },
  },
};
const story = ExplainerSchema.parse({
  id: "colors-test", jobId: "job", url: "https://example.org/story", title: "Research notes",
  summary: panel.caption, audienceLevel: "professional", createdAt: new Date().toISOString(), panels: [panel],
});
const dark = { background: "#102235", foreground: "#F0F6FB", accent: "#63FFD2" };
const input = (explainer: Explainer) => ({
  explainer, panel: explainer.panels[0], panelIndex: 1, totalPanels: explainer.panels.length, format: "square" as const,
});

async function main() {
  const templates = listAvailableTemplates();
  const badColors = [
    { background: "red" }, { foreground: "transparent" }, { accent: "#123456;</style>" },
    { paletteId: "fake" }, { stages: ["#112233"] }, { background: null }, { anotherField: "hello" },
  ];
  for (const value of badColors) assert.equal(StoryColorsSchema.safeParse(value).success, false);
  for (const paper of ["#000000", "#FFFFFF", "#778899", "#FFCC00", "#9F124E"]) {
    assert.ok(contrastRatio(readableInk(paper), paper) >= 4.5);
    const theme = resolveColors(dark, { background: paper, accent: paper });
    assert.ok(contrastRatio(theme.foreground, paper) >= 4.5);
    assert.ok(contrastRatio(theme.accentText, paper) >= 4.5);
    assert.equal(theme.accent, paper);
  }
  for (const seed of ["#888888", "#FFFFFF", "#000000", ...DIAGRAM_PALETTES.map(p => p.ink)]) {
    const suggestions = designSuggestions(seed, "classic");
    assert.equal(new Set(suggestions.map(s => s.colors.background)).size, 3);
    for (const { colors } of suggestions) {
      assert.ok(StoryColorsSchema.safeParse(colors).success);
      assert.ok(contrastRatio(colors.background, colors.foreground) >= 4.5);
      assert.equal(colors.stages?.length, 4);
      assert.ok(!designSuggestions(seed)[0].colors.stages);
    }
  }
  const editorial = getTemplate("editorial-report");
  const themes = new Set<string>();
  for (const palette of DIAGRAM_PALETTES) {
    const colors = StoryColorsSchema.parse(paletteTheme(palette));
    themes.add(JSON.stringify(colors));
    const themed = { ...story, template: editorial.id, panels: setPanelColors(story.panels, colors) };
    const theme = templateColors(editorial, themed);
    assert.equal(theme.background === "transparent", palette.family === "Neon", palette.name);
    assert.equal(theme.accent, palette.ink, palette.name);
    assert.ok(contrastRatio(theme.foreground, theme.paper) >= 4.5, palette.name);
    const rendered = await renderPanelWithCanvasOverride(editorial, input(themed));
    for (const color of [theme.foreground, theme.background, theme.accent]) {
      assert.ok(rendered.includes(color), palette.name + " missing " + color);
    }
  }
  assert.equal(themes.size, DIAGRAM_PALETTES.length, "Each editorial theme must map back to one palette.");
  const diagramColors: StoryColors = { ...dark, stages: ["#0A1333", "#FFBBCC", "#33CCFF", "#FCA937"], focus: "#AB369B", paletteId: "classic" };
  const panels = setPanelColors([panel, { ...panel, sectionId: "second" }], diagramColors);
  const reordered = { ...story, panels: panels.reverse() };
  assert.deepEqual(storyColors(reordered, "focus-callout"), diagramColors);
  assert.deepEqual(storyColors(reordered, "process-flow-moss"), dark);
  assert.deepEqual(storyColors(reordered, "swiss-poster"), dark);
  assert.equal(templateColors(getTemplate("color-roadmap"), reordered, null, "#C91473").accent, "#C91473");
  assert.notEqual(canvasSeedVersion(panel, "swiss-poster"), canvasSeedVersion(panels[1], "swiss-poster"));

  const magazine: Explainer = {
    ...story, template: "magazine-cover",
    panels: setPanelColors([panel, { ...panel, sectionId: "next", heading: "A different chapter" }], dark),
  };
  const cover = await renderLibraryCover(magazine, null);
  assert.equal(cover?.label, "Magazine Cover");
  assert.ok(cover.srcDoc);
  assert.ok(cover.srcDoc.includes(panel.heading));
  assert.ok(cover.srcDoc.includes("1/2"));
  assert.ok(!cover.srcDoc.includes("A different chapter"));
  const reorderedCover = await renderLibraryCover({ ...magazine, panels: [...magazine.panels].reverse() }, null);
  assert.ok(reorderedCover?.srcDoc?.includes("A different chapter"));
  const canvasPanel = { ...panel, content: markCanvasOverride('<svg data-readopp-paper="#FFEEDD"/>') };
  const canvasCover = await renderLibraryCover({ ...magazine, panels: [canvasPanel] }, null);
  assert.equal(canvasCover?.label, "Custom canvas");
  assert.ok(canvasCover?.srcDoc?.includes("background:#FFEEDD"));
  const large = { ...story, panels: [{ ...canvasPanel, content: canvasPanel.content + " ".repeat(60000) }] };
  const first = await renderLibraryCover(large, null);
  const changed = await renderLibraryCover({ ...large, updatedAt: "new-version" }, null);
  assert.ok(first?.src && changed?.src);
  assert.ok(first.src.startsWith("/api/explainers/colors-test/panels/guide/template-html?format=square"));
  assert.notEqual(first.src, changed?.src);

  for (const template of templates) {
    const id = template.id;
    const diagram = diagramFor(id);
    const colors = diagram ? { ...diagramColors, paletteId: diagram.palette.id } : dark;
    const original = { ...story, template: id };
    const custom = ExplainerSchema.parse(JSON.parse(JSON.stringify({ ...original, panels: setPanelColors(story.panels, colors) })));
    assert.deepEqual(storyColors(custom), colors, id);
    const clear = { ...original, panels: setPanelColors(story.panels, { background: "transparent" }) };
    const reset = { ...custom, panels: setPanelColors(custom.panels, null) };
    assert.equal(templateColors(template, clear).background, "transparent");
    assert.deepEqual(storyColors(reset), undefined);
    assert.equal(await renderPanelWithCanvasOverride(template, input(original)),
      await renderPanelWithCanvasOverride(template, input(reset)), id + " reset");
    for (const format of ["square", "vertical", "landscape"] as const) {
      const args = { ...input(custom), format };
      const html = await renderPanelWithCanvasOverride(template, args);
      if (format === (id.startsWith("tiktok-") ? "vertical" : "square")) {
        const preview = await renderLibraryCover(custom, null);
        assert.equal(preview?.format, format);
        if (Buffer.byteLength(html) > 48 * 1024) assert.ok(preview?.src?.includes("?format=" + format));
        else assert.equal(preview?.srcDoc, html, id + " library cover should match the saved first panel");
      }
      const source = await template.renderAttribution(args);
      if (template.drawPanel) {
        assert.ok(source.includes(story.title), id + " source should use story title");
        assert.ok(!source.includes(panel.heading), id + " source should omit panel heading");
        const shapes = template.drawPanel(args);
        const text = shapes.filter(shape => shape.type === "text");
        for (const value of [panel.heading, "Collect", "Review", "Draft", "Publish"]) {
          assert.ok(text.some(t => t.original === value && t.lines.join(" ") === value), id + " missing " + value);
        }
        const items = Array.from({ length: 10 }, (_, i) => ({ title: "Entry " + i, detail: "Details" }));
        const index = template.drawPanel({ ...args, panel: { ...args.panel, copyOverrides: { items } } });
        for (const item of items) assert.ok(index.some(s => s.type === "text" && s.original === item.title));
        const edited = { ...args.panel, copyOverrides: { primary: "Custom copy", items: [] } };
        const updated = await template.renderPanel({ ...args, panel: edited });
        assert.ok(updated.includes("Custom copy") && !updated.includes("Collect"), id + " edited copy");
      }
      for (const color of Object.values(dark)) {
        assert.ok(html.includes(color), id + " " + format + " missing " + color);
        assert.ok(source.includes(color), id + " " + format + " attribution missing " + color);
      }
      if (diagram) for (const color of diagramColors.stages!) assert.ok(html.includes(color), id);
      for (const doc of [await renderPanelWithCanvasOverride(template, { ...input(clear), format }),
        await template.renderAttribution({ explainer: clear, format })]) {
        assert.match(doc, /background:\s*transparent/, id);
      }
    }
    const scene = createEditableTemplateScene({ ...input(custom), template: id });
    assert.equal((scene.appState as { viewBackgroundColor: string }).viewBackgroundColor, dark.background, id);
    const authored = { ...panel, content: markCanvasOverride(panel.content) };
    assert.equal(await renderPanelWithCanvasOverride(template, { ...input(custom), panel: authored }),
      await renderPanelWithCanvasOverride(template, { ...input(original), panel: authored }), id + " authored panel");
  }
  const template = getTemplate("tachyon");
  const clearCanvas = { ...panel, content: markCanvasOverride('<svg data-readopp-paper="transparent"/>') };
  const canvas = await renderPanelWithCanvasOverride(template, { ...input(story), panel: clearCanvas });
  assert.match(canvas, /background:transparent/);
  const explainer = { ...story, panels: setPanelColors(story.panels, dark) };
  const html = await template.renderPanel(input(explainer));
  assert.ok(html.includes(panel.content), "leave embedded artwork unchanged");
  const video = await buildVideoHtml({ template, explainer, format: "square" });
  assert.ok(video.html.includes("background: " + dark.background));
  const transparent = { ...story, panels: setPanelColors(story.panels, { background: "transparent" }) };
  const opaqueVideo = await buildVideoHtml({ template, explainer: transparent, format: "vertical" });
  assert.ok(opaqueVideo.html.includes("background: #FFFFFF"));
  console.log("Passed " + templates.length + " templates across three formats, library covers, source slides, native scenes, resets and video colors.");
}

main().catch(error => { console.error(error); process.exitCode = 1; });
