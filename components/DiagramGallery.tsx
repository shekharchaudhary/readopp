"use client";

import { useState } from "react";
import {
  DIAGRAM_LAYOUTS, DIAGRAM_NAMES, DIAGRAM_PALETTES, diagramId, diagramPaper, diagramFor,
  type DiagramLayout, type DiagramPalette,
} from "@/lib/shared/diagramPalettes";
import { DiagramPalettes } from "./DiagramPalettes";
import { DiagramSpecimen } from "./DiagramSpecimen";
import { ColorStudio } from "./ColorStudio";
import { INK } from "@/lib/templates/diagramDrawing";
import type { StoryColors } from "@/lib/shared/storyColors";

export function DiagramGallery() {
  const [layout, setLayout] = useState<DiagramLayout>("color-roadmap");
  const [palette, setPalette] = useState<DiagramPalette>(DIAGRAM_PALETTES[0]);
  const [enlarged, setEnlarged] = useState(false);
  const [colors, setColors] = useState<StoryColors>();
  const id = diagramId(layout, palette);
  const background = diagramPaper(palette);

  return (
    <section id="diagrams" className="mb-12 scroll-mt-2 rounded-2xl border border-paper-line bg-surface p-4 sm:p-7" aria-labelledby="diagram-title">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-medium tracking-tight text-ink" id="diagram-title">Diagram templates</h2>
        <span className="text-xs text-ink-muted">{DIAGRAM_LAYOUTS.length} layouts · {DIAGRAM_PALETTES.length} palettes</span>
      </div>
      <DiagramPalettes selected={palette} onSelect={next => {
        setPalette(next);
        if (next.id !== palette.id && colors?.paletteId) {
          const { background, foreground, accent } = colors;
          setColors(background || foreground || accent ? { background, foreground, accent } : undefined);
        }
      }} />
      <div className="my-4 flex flex-wrap items-center justify-between gap-3 sm:my-5">
        <div role="group" aria-label="Diagram layout" className="flex flex-wrap gap-1.5 sm:gap-2">
          {DIAGRAM_LAYOUTS.map(option => (
            <button key={option} type="button" aria-pressed={layout === option} onClick={() => setLayout(option)}
              className={`rounded-full border px-2 py-2 text-[11px] font-medium sm:px-3 sm:text-xs ${
                layout === option ? "border-ink bg-ink text-paper" : "border-paper-line text-ink-soft hover:border-ink-muted"
              }`}>
              {DIAGRAM_NAMES[option]}
            </button>
          ))}
        </div>
        <ColorStudio sample template={id} defaults={{ background, foreground: INK, accent: palette.ink }}
          value={colors} preview={(draft, template) => <DiagramSpecimen id={diagramFor(template)!.id} colors={draft} />}
          onApply={async (next, template) => {
            setPalette(diagramFor(template)!.palette);
            setColors(next ?? undefined);
          }}
          note="Save a palette here to use it in any story in this browser." />
      </div>
      <div id="diagram-example" className="overflow-x-auto rounded-xl border border-paper-line">
        <div className={enlarged ? "min-w-[760px] md:min-w-0" : ""}>
          <DiagramSpecimen id={id} colors={colors} wide />
        </div>
      </div>
      <button type="button" aria-controls="diagram-example" aria-expanded={enlarged}
        onClick={() => setEnlarged(value => !value)}
        className="mt-2 min-h-10 text-xs font-semibold text-ink underline underline-offset-4 md:hidden">
        {enlarged ? "Fit to screen" : "Enlarge diagram"}
      </button>
      <p className="mt-3 text-xs text-ink-muted" aria-live="polite">
        {DIAGRAM_NAMES[layout]} · {palette.name}{colors && " (customized)"}. {(colors?.background ?? background) === "transparent" && "PNG exports have a transparent background. "}
        {colors ? "Save your palette in Customize colors, then select it under Colors in your story." : "Choose this combination under Diagrams in your story’s template picker."}
      </p>
    </section>
  );
}
