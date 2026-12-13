import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createEditableTemplateScene } from "../lib/editor/templateScene";
import { EXPORT_DIMENSIONS } from "../lib/export/dimensions";
import { DIAGRAM_LAYOUTS, DIAGRAM_PALETTES, DIAGRAMS, PALETTE_FAMILIES, diagramFor, diagramId, diagramPaper } from "../lib/shared/diagramPalettes";
import { INK, type DiagramShape } from "../lib/templates/diagramDrawing";
import { TemplateIdSchema, type Explainer, type RenderedPanel } from "../lib/shared/schemas";
import { markCanvasOverride, renderPanelWithCanvasOverride } from "../lib/templates/canvasOverride";
import { colorDiagramShapes } from "../lib/templates/color-diagrams";
import { getTemplate, listAvailableTemplates } from "../lib/templates/registry";

const panel: RenderedPanel = {
  sectionId: "test", heading: "From a first idea to a working system",
  caption: "Each stage builds on the evidence from the previous step.",
  format: "svg", content: "<svg/>", validated: true, fallback: false, edited: false,
  plan: {
    sectionId: "test", visualType: "framework", caption: "A clear sequence.",
    narrativeReason: "Explain the process.",
    framework: {
      label: "Build with evidence",
      steps: [
        { name: "Explore", description: "Start with a question worth answering. Gather the source material." },
        { name: "Evaluate", description: "Compare the evidence. Separate a useful signal from noise." },
        { name: "Refine", description: "Test the explanation and correct what does not hold up." },
        { name: "Apply", description: "Turn the strongest idea into something people can use." },
      ],
    },
  },
};
const explainer = {
  id: "test", title: "Build with evidence", summary: panel.caption,
  url: "https://example.com/research", panels: [panel],
} as Explainer;
const input = { explainer, panel, panelIndex: 1, totalPanels: 1 };
const formats = ["square", "vertical", "landscape"] as const;

function checkBounds(shapes: ReturnType<typeof colorDiagramShapes>, w: number, h: number) {
  for (const shape of shapes) {
    if ("points" in shape) {
      for (const [x, y] of shape.points) assert.ok(x >= 0 && y >= 0 && x <= w && y <= h);
      continue;
    }
    assert.ok(shape.w > 0 && shape.h > 0, JSON.stringify(shape));
    assert.ok(shape.x >= 0 && shape.y >= 0 && shape.x + shape.w <= w + .1 && shape.y + shape.h <= h + .1);
  }
}

function checkContent() {
  const findings: RenderedPanel = {
    ...panel, plan: {
      ...panel.plan!, framework: null, visualType: "key_findings",
      keyFindings: { label: "Independent findings", findings: [
        { title: "One", detail: "First observation" }, { title: "Two", detail: "Second observation" },
      ] },
    },
  };
  assert.ok(!colorDiagramShapes(findings, "process-flow").some(s => s.type === "arrow"),
    "Independent findings must not imply a causal sequence");

  for (const count of [0, 1, 4, 6, 10, 12, 36, 50]) {
    const nodes = Array.from({ length: count }, (_, i) => ({
      id: String(i), label: "Step " + (i + 1), subtitle: "Source · Result", group: "Stage " + i,
      role: i === 1 ? "highlight" as const : "normal" as const,
    }));
    const story: RenderedPanel = {
      ...panel, plan: {
        ...panel.plan!, framework: null, visualType: "flowchart", nodes,
        edges: nodes.slice(1).map((node, i) => ({ from: nodes[i].id, to: node.id })),
      },
    };
    for (const layout of DIAGRAM_LAYOUTS) {
      for (const { w, h } of Object.values(EXPORT_DIMENSIONS)) {
        const shapes = colorDiagramShapes(story, layout, w, h);
        checkBounds(shapes, w, h);
        if (count <= 36) {
          for (const node of nodes) assert.ok(shapes.some(s => s.type === "text" && s.original.includes(node.label)));
        }
        if (count > 1 && layout === "focus-callout") {
          assert.ok(shapes.some(s => s.type === "box" && s.fill === DIAGRAM_PALETTES[0].focus));
        }
      }
    }
  }
}

function luminance(hex: string) {
  assert.match(hex, /^#[0-9a-f]{6}$/i);
  const [r, g, b] = [1, 3, 5].map(offset => {
    const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}

function checkContrast(text: string, background: string, context: string) {
  const a = luminance(text), b = luminance(background);
  assert.ok((Math.max(a, b) + .05) / (Math.min(a, b) + .05) >= 4.5, `${context} (${text} on ${background})`);
}

function checkLabels(shapes: ReturnType<typeof colorDiagramShapes>) {
  // Use the last painted box or number badge under the center of each label.
  const fills = shapes.filter((shape): shape is Extract<DiagramShape, { fill: string }> => "fill" in shape).reverse();
  for (const label of shapes) {
    if (label.type !== "text") continue;
    const x = label.x + label.w / 2, y = label.y + label.h / 2;
    const background = fills.find(box =>
      x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h);
    assert.ok(background);
    // Clear diagrams are previewed on a light surface.
    checkContrast(label.color, background.fill === "transparent" ? "#FFFFFF" : background.fill, label.original);
  }
}

function checkPalettes() {
  assert.ok(DIAGRAM_PALETTES.length >= 30);
  assert.ok(PALETTE_FAMILIES.includes("Olive"));
  assert.ok(PALETTE_FAMILIES.includes("Neon"));
  assert.equal(new Set(DIAGRAM_PALETTES.map(p => p.name)).size, DIAGRAM_PALETTES.length);
  assert.equal(new Set(DIAGRAM_PALETTES.map(p => p.stages.join())).size, DIAGRAM_PALETTES.length);
  for (const family of PALETTE_FAMILIES) {
    assert.ok(DIAGRAM_PALETTES.filter(p => p.family === family).length >= 5);
  }
  for (const palette of DIAGRAM_PALETTES) {
    for (const fill of [...palette.stages, palette.focus]) {
      checkContrast(INK, fill, palette.name);
    }
    assert.equal(diagramPaper(palette), palette.family === "Neon" ? "transparent" : "#FFFFFF");
    checkContrast(palette.ink, "#FFFFFF", palette.name);
  }
  assert.equal(new Set(DIAGRAMS.map(d => d.id)).size, DIAGRAM_PALETTES.length * DIAGRAM_LAYOUTS.length);
  for (const layout of DIAGRAM_LAYOUTS) assert.equal(diagramId(layout, DIAGRAM_PALETTES[0]), layout);
}

async function main() {
  checkPalettes();
  const available = new Set(listAvailableTemplates().map(template => template.id));
  const outputs = new Set<string>();
  await mkdir("tmp/color-diagrams", { recursive: true });

  for (const { id, palette } of DIAGRAMS) {
    assert.equal(diagramFor(id)?.palette, palette);
    assert.equal(TemplateIdSchema.parse(id), id);
    assert.ok(available.has(id));
    const template = getTemplate(id);
    assert.equal(template.category, "Diagrams");
    assert.equal(template.preview.background, diagramPaper(palette));
    for (const format of formats) {
      const { w, h } = EXPORT_DIMENSIONS[format];
      const shapes = colorDiagramShapes(panel, id, w, h, { source: "example.com", page: "1 / 1" });
      checkBounds(shapes, w, h);
      checkLabels(shapes);
      checkLabels(colorDiagramShapes({ ...panel, plan: undefined }, id, w, h));
      const html = await renderPanelWithCanvasOverride(template, { ...input, format });
      const attribution = await template.renderAttribution({ explainer, format });
      for (const document of [html, attribution]) {
        assert.ok(document.includes(`background:${diagramPaper(palette)};`));
        const backdrop = `<rect x="0" y="0" width="${w}" height="${h}"`;
        assert.equal(document.includes(backdrop), palette.family !== "Neon", id);
      }
      await writeFile(`tmp/color-diagrams/${id}-${format}.html`, html);
      for (const label of ["Explore", "Evaluate", "Refine", "Apply", ...palette.stages]) assert.ok(html.includes(label));
      assert.ok(attribution.includes("example.com"));
      outputs.add(html);
    }
    const scene = createEditableTemplateScene({ ...input, template: id });
    assert.equal((scene.appState as { viewBackgroundColor: string }).viewBackgroundColor, diagramPaper(palette));
    const elements = scene.elements as Record<string, unknown>[];
    assert.ok(elements.some(el => el.type === "arrow"));
    assert.ok(elements.some(el => el.type === "text" && el.originalText === "Explore"));
    assert.ok(elements.every(el => el.type !== "image"), "Diagram elements must remain editable");
  }
  assert.equal(outputs.size, DIAGRAMS.length * formats.length);
  checkContent();

  const template = getTemplate("color-roadmap");
  const unsafe = {
    ...panel, heading: '<script>alert("x")</script>',
    copyOverrides: { items: [{ title: "<img src=x onerror=alert(1)>", detail: '& "safe"' }] },
  };
  const safe = await template.renderPanel({ ...input, panel: unsafe, format: "square" });
  assert.ok(!safe.includes("<script>") && !safe.includes("<img") && !safe.includes("Explore"));
  const custom = { ...panel, content: markCanvasOverride("<svg><text>My own design</text></svg>") };
  const html = await renderPanelWithCanvasOverride(template, { ...input, panel: custom, format: "square" });
  assert.ok(html.includes(custom.content));
  assert.ok(html.includes("background:#FAF9F5"));
  const clear = await renderPanelWithCanvasOverride(getTemplate("color-roadmap-arcade"), {
    ...input, panel: custom, format: "square",
  });
  assert.ok(clear.includes(custom.content) && clear.includes("background:transparent"));
  console.log(`Passed ${DIAGRAMS.length} templates and ${outputs.size} exports, editable scenes, density, overrides and escaping.`);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
