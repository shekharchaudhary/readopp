"use client";

import { useState } from "react";
import { z } from "zod";
import type { TemplateId } from "@/lib/shared/schemas";
import { diagramFor } from "@/lib/shared/diagramPalettes";
import { StoryColorsSchema, type StoryColors } from "@/lib/shared/storyColors";
import { TemplatedPanelPreview } from "./TemplatedPanelPreview";
import type { TemplateOption } from "./TemplatePicker";

type SavedDesign = { name: string; id: TemplateId; colors: StoryColors };
export type Library = { favorites: TemplateId[]; recent: TemplateId[]; designs: SavedDesign[] };
const key = "readopp.design-library.v1";
const empty: Library = { favorites: [], recent: [], designs: [] };

// The picker intersects these IDs with the current catalog and entitlement
// before showing an action. No story text or account data enters storage.
const id = z.custom<TemplateId>(value => typeof value === "string" && /^[a-z0-9-]{1,80}$/.test(value));
const librarySchema = z.object({
  favorites: z.array(id), recent: z.array(id).max(8),
  designs: z.array(z.object({ name: z.string().trim().min(1).max(40), id, colors: StoryColorsSchema })),
});

function readLibrary(): Library {
  try {
    const result = librarySchema.safeParse(JSON.parse(localStorage.getItem(key) ?? "null"));
    return result.success ? result.data : empty;
  } catch { return empty; }
}

export function useDesignLibrary() {
  const [library, setLibrary] = useState<Library>(empty);
  const [storageError, setStorageError] = useState(false);
  function update(next: Library) {
    setLibrary(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setStorageError(false);
    } catch { setStorageError(true); }
  }
  function toggle(id: TemplateId) {
    const ids = library.favorites;
    update({ ...library, favorites: ids.includes(id) ? ids.filter(i => i !== id) : [id, ...ids] });
  }
  function remember(id: TemplateId) {
    update({ ...library, recent: [id, ...library.recent.filter(i => i !== id)].slice(0, 8) });
  }
  return { library, storageError, toggle, remember, update, load: () => setLibrary(readLibrary()) };
}

export type Choice = { id: TemplateId; colors?: StoryColors; name?: string };
export type Pair = [Choice, Choice];
export type PreviewPanel = { sectionId: string; heading: string };
const button = "min-h-10 rounded-full border border-paper-line bg-surface px-4 text-xs font-semibold text-ink transition hover:border-ink-muted disabled:opacity-50";
const primary = "min-h-10 rounded-full bg-ink px-4 text-xs font-semibold text-paper transition hover:opacity-90 disabled:opacity-50";

export function DesignComparison({ pair, change, panels, options, explainerId, current, onPick, busy, copyOnly }: {
  pair: Pair; change: (pair: Pair) => void; panels: PreviewPanel[]; options: TemplateOption[];
  explainerId: string; current: TemplateId; busy: boolean; copyOnly: boolean;
  onPick: (id: TemplateId, colors?: StoryColors) => void;
}) {
  const [index, setIndex] = useState(0);
  const panel = panels[index] ?? panels[0];
  return (
    <section aria-label="Compare designs" className="mx-auto max-w-4xl">
      <div className="mb-4 flex items-center justify-center gap-3">
        <button type="button" aria-label="Previous panel" disabled={!index} className={button} onClick={() => setIndex(index - 1)}>←</button>
        <span className="max-w-[60%] truncate text-sm font-medium" aria-live="polite">Panel {index + 1} of {panels.length} · {panel.heading}</span>
        <button type="button" aria-label="Next panel" disabled={index + 1 >= panels.length} className={button} onClick={() => setIndex(index + 1)}>→</button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-6">
        {pair.map(({ id, colors, name }, side) => {
          const opt = options.find(o => o.id === id);
          if (!opt) return <p key={side} role="status">This template is unavailable.</p>;
          const applied = !copyOnly && current === id && !colors;
          const draft = colors && JSON.stringify(colors);
          return (
            <div key={side} className="min-w-0 space-y-3">
              <select aria-label={side ? "Right design" : "Left design"} value={id}
                className="w-full rounded-xl border border-paper-line bg-surface px-2 py-2 text-xs font-medium text-ink sm:text-sm"
                onChange={event => {
                  const next: Pair = [...pair];
                  next[side] = { id: event.target.value as TemplateId };
                  change(next);
                }}>
                {options.filter(o => o.available).map(o => <option key={o.id} value={o.id}>
                  {id === o.id && name ? name + " · " : ""}{o.name}{o.locked ? " · Pro" : ""}
                </option>)}
              </select>
              <TemplatedPanelPreview key={id + draft + panel.sectionId} explainerId={explainerId}
                sectionId={panel.sectionId} templateId={id} cacheKey={id} draftColors={draft} previewTemplate />
              {opt.locked ? <a href="/pricing" className={"block text-center " + primary}>Unlock with Pro →</a> :
              <button type="button" className={"w-full " + (applied ? button : primary)}
                disabled={busy || applied} onClick={() => onPick(id, colors)}>
                {applied ? "Current design" : copyOnly ? "Save a copy" : "Apply design"}
              </button>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function SavedDesigns({ library, update, current, colors, options, compare, canPreview }: {
  library: Library; update: (next: Library) => void; current: TemplateId; colors?: StoryColors;
  options: TemplateOption[]; compare: (design: Choice) => void; canPreview: boolean;
}) {
  const [name, setName] = useState("");
  const label = name.trim();
  const duplicate = library.designs.some(d => d.name.toLowerCase() === label.toLowerCase());
  const active = options.find(option => option.id === current);
  return (
    <section>
      <h3 className="text-lg font-semibold">Save the current design</h3>
      <p className="mt-1 text-sm text-ink-soft">{active?.name} and its story colors will be available in this browser. Story text and custom canvases stay with the story.</p>
      <form className="my-4 flex max-w-lg items-center gap-2" onSubmit={event => {
        event.preventDefault();
        if (!label || duplicate || !active) return;
        const design = { id: current, name: label, colors: colors ?? {} };
        update({ ...library, designs: [design, ...library.designs] });
        setName("");
      }}>
        <input className="min-w-0 flex-1 rounded-xl border border-paper-line bg-surface px-3 py-2 text-sm text-ink"
          aria-label="Design name" placeholder="Design name" maxLength={40} value={name} onChange={e => setName(e.target.value)} />
        <button className={primary} disabled={!label || duplicate || !active}>Save design</button>
      </form>
      {duplicate && <p role="status" className="mb-4 text-sm text-ink-soft">Choose a different name for this design.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {library.designs.map(d => {
          const option = options.find(o => o.id === d.id);
          if (!option) return null;
          const swatches = d.colors.stages ?? diagramFor(d.id)?.palette.stages ??
            [d.colors.background ?? option.preview.background, d.colors.accent ?? option.preview.accent, d.colors.foreground ?? option.preview.foreground];
          return <article key={d.name} className="rounded-2xl border border-paper-line bg-surface p-4">
            <div className="flex h-9 overflow-hidden rounded-lg border border-paper-line">
              {swatches.map((background, i) => <span key={i} className="flex-1" style={{background}} />)}
            </div>
            <h4 className="mt-3 break-words font-semibold">{d.name}</h4>
            <p className="mb-3 text-xs text-ink-muted">{option.name}</p>
            <div className="flex items-center justify-between">
              <button className={button} type="button" disabled={!canPreview} onClick={() => compare(d)}>Preview design</button>
              <button type="button" aria-label={"Remove " + d.name} className="p-2 text-xs text-ink-soft hover:underline"
                onClick={() => update({ ...library, designs: library.designs.filter(item => item !== d) })}>Remove</button>
            </div>
          </article>;
        })}
      </div>
    </section>
  );
}
