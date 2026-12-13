"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { diagramFor, diagramId, diagramPaper, DIAGRAM_PALETTES, type DiagramPalette } from "@/lib/shared/diagramPalettes";
import { PaletteGrid } from "./DiagramPalettes";
import type { TemplateId } from "@/lib/shared/schemas";
import {
  contrastRatio, designSuggestions, DARK_PAPER, hasColors, hexColor, paletteTheme, resolveColors, StoryColorsSchema,
  type ColorDefaults, type StoryColors,
} from "@/lib/shared/storyColors";

const presets = [
  ["Lapis", "#EEF3FF", "#172A54", "#345FCA"],
  ["Ember light", "#FFF1E5", "#482516", "#C84916"],
  ["Olive", "#F4F5DF", "#26381F", "#677F2B"],
  ["Berry", "#FAEAF2", "#511C40", "#BA2869"],
  ["Night", "#161C34", "#F2F6FF", "#A9A1FF"],
  ["Ocean", "#083F46", "#E4FFFC", "#57E4C5"],
] as const;
const libraryKey = "readopp.color-palettes.v1";
const backgrounds = [
  ["Default", undefined], ["White", "#FFFFFF"], ["Dark", DARK_PAPER], ["Clear", "transparent"],
] as const;
const isCustomBackground = (color?: string) => !backgrounds.some(([, preset]) => color === preset);
type Saved = { name: string; colors: StoryColors };

function loadPalettes(): Saved[] {
  try {
    const entries: unknown = JSON.parse(localStorage.getItem(libraryKey) ?? "[]");
    if (Array.isArray(entries)) return entries.filter(item =>
      typeof item?.name === "string" && item.name.length <= 32 && StoryColorsSchema.safeParse(item.colors).success
    );
  } catch { /* Browser storage may be unavailable. */ }
  return [];
}

function ColorField({ label, color, onChange }: { label: string; color: string; onChange: (color: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && !hexColor.safeParse(draft).success;
  return (
    <div>
      <span className="mb-1.5 block text-xs font-medium text-ink-soft">{label}</span>
      <div className="flex h-10 items-center gap-2 rounded-lg border border-paper-line bg-surface px-2 focus-within:border-sky">
        <label className="relative h-6 w-6 shrink-0 overflow-hidden rounded-md ring-1 ring-inset ring-black/10" style={{ backgroundColor: color }}>
          <input type="color" aria-label={label + " color"} value={color} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            onChange={event => { setDraft(null); onChange(event.target.value.toUpperCase()); }} />
        </label>
        <input type="text" spellCheck={false} autoComplete="off" aria-label={label + " hex"} aria-invalid={invalid}
          className="min-w-0 flex-1 bg-transparent font-mono text-xs uppercase text-ink outline-none"
          value={draft ?? color} maxLength={7} onFocus={e => e.currentTarget.select()}
          onChange={event => {
            let value = event.target.value.trim().toUpperCase();
            if (value && !value.startsWith("#")) value = "#" + value;
            setDraft(value);
            if (hexColor.safeParse(value).success) onChange(value);
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}
        />
      </div>
      {invalid && <span className="mt-1 block text-[11px] text-coral-deep">Use six hex digits</span>}
    </div>
  );
}

interface Props {
  template: TemplateId;
  defaults: ColorDefaults;
  value?: StoryColors;
  preview: (draft: StoryColors, template: TemplateId) => ReactNode;
  onApply: (colors: StoryColors | null, template: TemplateId, defaults: ColorDefaults) => Promise<void>;
  sample?: boolean;
  note?: string;
}

export function ColorStudio(props: Props) {
  const [open, setOpen] = useState(false);
  const theme = resolveColors(props.defaults, props.value);
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-expanded={open}
        className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-paper-line bg-surface px-3.5 text-sm font-medium text-ink-soft transition hover:border-ink-muted hover:text-ink"
        onClick={() => setOpen(true)}>
        <span aria-hidden className="flex -space-x-1">
          {[theme.background, theme.accent, theme.foreground].map((color, i) => (
            <span key={i} className={`h-3.5 w-3.5 rounded-full border border-black/10 ring-1 ring-surface ${color === "transparent" ? "color-preview-grid" : ""}`}
              style={{ backgroundColor: color }} />
          ))}
        </span>
        {props.sample ? "Customize colors" : "Colors"}
      </button>
      {open && <ColorDialog {...props} close={() => setOpen(false)} />}
    </>
  );
}

function ColorDialog({ template, defaults: original, value, preview, onApply, sample, note, close }: Props & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const settings = useRef<HTMLDivElement>(null);
  const library = useRef<HTMLParagraphElement>(null);
  const controls = useRef<HTMLFieldSetElement>(null);
  const [draftTemplate, setDraftTemplate] = useState(template);
  const [draft, setDraft] = useState<StoryColors>(value ?? {});
  const [suggestionSeed, setSuggestionSeed] = useState<string>();
  const [custom, setCustom] = useState(isCustomBackground(value?.background));
  const [saved, setSaved] = useState(loadPalettes);
  const [name, setName] = useState("");
  const [naming, setNaming] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const diagram = diagramFor(draftTemplate);
  const palette = diagram?.palette;
  const defaults = palette
    ? { ...original, background: diagramPaper(palette), accent: palette.ink }
    : original;
  const theme = resolveColors(defaults, draft);
  const selected = palette ?? DIAGRAM_PALETTES.find(p => {
    const colors = paletteTheme(p);
    return colors.background === theme.background && colors.foreground === theme.foreground && colors.accent === theme.accent;
  });
  const stages = draft.stages ?? palette?.stages;
  const focus = draft.focus ?? palette?.focus;
  const contrast = contrastRatio(theme.foreground, theme.paper);
  useEffect(() => {
    const node = dialog.current!;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    node.showModal();
    return () => { node.close(); document.body.style.overflow = previous; };
  }, []);

  function change(update: StoryColors, customMode = update.background === draft.background ? custom : isCustomBackground(update.background)) {
    setSuggestionSeed(undefined);
    setCustom(customMode);
    setDraft(update);
    setError("");
    setMessage("");
  }

  function selectBackground(background: StoryColors["background"], customMode: boolean) {
    const next = { ...draft, background };
    const { foreground, paper } = resolveColors(defaults, next);
    if (contrastRatio(foreground, paper) < 4.5) next.foreground = undefined;
    change(next, customMode);
  }

  function choosePalette(next: DiagramPalette) {
    if (diagram) {
      // Use the real layout variant so the picker, canvas and exports agree.
      setDraftTemplate(diagramId(diagram.layout, next));
      change({}, false);
    } else {
      change(paletteTheme(next));
    }
  }

  function storePalettes(entries: Saved[], confirmation: string) {
    try {
      localStorage.setItem(libraryKey, JSON.stringify(entries));
      setSaved(entries);
      setNaming(false);
      setName("");
      setMessage(confirmation);
    } catch {
      setMessage("Allow browser storage to save palettes on this device.");
    }
  }

  function savePalette() {
    const label = name.trim();
    if (!label) return;
    const colors: StoryColors = {
      background: theme.background, foreground: theme.foreground, accent: theme.accent,
      ...(stages && { stages: [...stages], focus }),
    };
    storePalettes([{ name: label, colors }, ...saved.filter(entry => entry.name !== label)], "Saved in this browser.");
  }

  function reuse(colors: StoryColors) {
    const { background, foreground, accent } = colors;
    change({
      background, foreground, accent,
      ...(palette && colors.stages && { stages: colors.stages, focus: colors.focus, paletteId: palette.id }),
    });
  }

  async function apply() {
    setBusy(true);
    setError("");
    try {
      await onApply(hasColors(draft) ? draft : null, draftTemplate, defaults);
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your colors.");
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="color-title" data-motion-dialog
      onCancel={e => { e.preventDefault(); if (!busy) close(); }}
      onClick={e => { if (!busy && e.target === dialog.current) close(); }}
      className="m-auto max-h-[94dvh] w-[min(940px,96vw)] max-w-none overflow-hidden rounded-[24px] border border-paper-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-sm">
      <div className="flex max-h-[93dvh] flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-paper-line px-5 py-4 sm:px-7">
          <h2 id="color-title" className="text-lg font-semibold tracking-tight sm:text-xl">Colors &amp; background</h2>
          <button type="button" aria-label="Close colors" disabled={busy} onClick={close}
            className="grid h-8 w-8 place-items-center rounded-full border border-paper-line text-lg hover:bg-paper-soft">×</button>
        </header>
        <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] md:grid-cols-[1.12fr_1fr] md:grid-rows-1">
          <div className="flex items-center justify-center bg-paper-soft p-4 md:p-7">
            <div className="w-full max-w-[min(50vw,23dvh)] md:max-w-[min(420px,52dvh)]">
              {preview(draft, draftTemplate)}
            </div>
          </div>
          <fieldset ref={controls} disabled={busy} className="min-h-0 min-w-0 space-y-5 overflow-y-auto overscroll-contain px-4 pb-5 md:px-5 lg:px-7">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-paper-line bg-surface py-3">
              <button type="button" className="text-xs font-semibold hover:underline min-[375px]:text-sm"
                onClick={() => controls.current?.scrollTo({ top: 0 })}>
                All {DIAGRAM_PALETTES.length} palettes
              </button>
              {saved.length > 0 && (
                <button type="button" className="ml-auto min-h-8 text-xs font-medium hover:underline"
                  onClick={() => library.current?.scrollIntoView({ block: "start" })}>
                  Saved
                </button>
              )}
              <button type="button" className="inline-flex min-h-8 items-center rounded-full border border-paper-line px-3 text-xs font-medium hover:border-ink-muted"
                onClick={() => settings.current?.scrollIntoView({ block: "start" })}>
                Customize
              </button>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold">From your accent</h3>
              <div role="group" aria-label="From your accent" className="grid grid-cols-3 gap-2">
                {designSuggestions(suggestionSeed ?? theme.accent, palette?.id).map(({ name, colors }) => (
                  <button type="button" key={name} onClick={() => {
                    change(colors);
                    setSuggestionSeed(suggestionSeed ?? theme.accent);
                  }} aria-pressed={colors.background === draft.background && colors.accent === draft.accent}
                    className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-paper-line text-xs font-semibold aria-pressed:ring-2 aria-pressed:ring-ink"
                    style={{ background: colors.background, color: colors.foreground }}>
                    <span className="h-3 w-3 rounded-full" style={{ background: colors.accent }} />{name}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <PaletteGrid compact selected={selected} onSelect={choosePalette} />
            </div>
            <div ref={settings} className="scroll-mt-16 border-t border-paper-line pt-4">
              <h3 className="mb-2 text-sm font-semibold">Background</h3>
              <div className="grid grid-cols-5 gap-1.5">
                {[...backgrounds, ["Custom", custom ? draft.background : "#E7DBFD"] as const].map(([label, color]) => {
                  const active = label === "Custom" ? custom : !custom && color === draft.background;
                  return (
                    <button key={label} type="button" aria-pressed={active} onClick={() => selectBackground(color, label === "Custom")}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border px-0.5 py-2 text-[11px] transition ${active ? "border-ink bg-paper ring-1 ring-ink" : "border-paper-line hover:border-ink-muted"}`}>
                      <span aria-hidden className={`h-6 w-6 rounded-full border border-black/10 ${(color ?? defaults.background) === "transparent" ? "color-preview-grid" : ""}`}
                        style={{ backgroundColor: color ?? defaults.background, ...(label === "Custom" && !custom && { backgroundImage: "conic-gradient(#FF8585,#FFD16C,#74D6B3,#77B6FF,#B393FF,#FF8585)" }) }} />
                      {label}
                    </button>
                  );
                })}
              </div>
              {custom && <div className="mt-3"><ColorField label="Background" color={theme.paper} onChange={background => selectBackground(background, true)} /></div>}
              {theme.background === "transparent" && <p className="mt-2 text-xs text-ink-muted">Transparent PNG · Video uses white.</p>}
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Story colors</h3>
                <button type="button" className="text-xs font-medium text-sky-deep hover:underline"
                  onClick={() => change({ ...draft, foreground: undefined })}>Auto text</button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <ColorField label="Text" color={theme.foreground} onChange={foreground => change({ ...draft, foreground })} />
                <ColorField label="Accent" color={theme.accent} onChange={accent => change({ ...draft, accent })} />
              </div>
              {contrast < 4.5 && <p role="status" className="mt-2 text-xs text-coral-deep">Low text contrast on {theme.background === "transparent" ? "white" : "this background"}. Try Auto text.</p>}
            </div>
            {palette && stages && focus && (
              <div>
                <h3 className="mb-2 text-sm font-semibold">Diagram colors</h3>
                <div className={diagram.layout === "focus-callout" ? "grid grid-cols-5 gap-2" : "grid grid-cols-4 gap-2"}>
                  {(diagram.layout === "focus-callout" ? [...stages, focus] : stages).map((color, index) => {
                    const label = index === 4 ? "Focus" : "Step " + (index + 1);
                    return (
                      <label key={label} className="flex flex-col gap-1 text-center text-[11px] text-ink-soft">
                        <span className="relative block h-8 overflow-hidden rounded-lg ring-1 ring-inset ring-black/10 focus-within:outline" style={{ backgroundColor: color }}>
                          <input type="color" value={color} aria-label={label + " color"} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" onChange={e => {
                            const next = e.target.value.toUpperCase();
                            const update = { ...draft, paletteId: palette.id };
                            if (index === 4) change({ ...update, focus: next });
                            else {
                              const values: [string, string, string, string] = [...stages];
                              values[index] = next;
                              change({ ...update, stages: values });
                            }
                          }} />
                        </span>
                        {label}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="border-t border-paper-line pt-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold">More presets</h3>
                <button type="button" className="text-xs font-medium text-sky-deep hover:underline" onClick={() => setNaming(!naming)}>
                  {naming ? "Cancel" : "+ Save palette"}
                </button>
              </div>
              {naming && (
                <form className="mb-3 flex gap-2" onSubmit={e => { e.preventDefault(); savePalette(); }}>
                  <input aria-label="Palette name" className="min-w-0 flex-1 rounded-lg border border-paper-line bg-paper p-2 text-xs" placeholder="Palette name" maxLength={32}
                    value={name} onChange={e => setName(e.target.value)} />
                  <button disabled={!name.trim()} className="rounded-lg bg-ink px-3 text-xs text-paper disabled:opacity-40">
                    {saved.some(entry => entry.name === name.trim()) ? "Update" : "Save"}
                  </button>
                </form>
              )}
              {message && <p role="status" className="mb-2 text-xs text-ink-soft">{message}</p>}
              <div className="grid grid-cols-3 gap-2">
                {presets.map(([title, background, foreground, accent]) => (
                  <button type="button" key={title} className="rounded-lg border border-paper-line p-1.5 text-left text-[11px] font-medium transition hover:border-ink-muted"
                    onClick={() => change({ ...draft, background, foreground, accent })}>
                    <Swatches colors={[background, foreground, accent]} />
                    {title}
                  </button>
                ))}
              </div>
              {saved.length > 0 && <p ref={library} className="mb-1 mt-4 scroll-mt-16 text-xs text-ink-muted">Saved in this browser</p>}
              {saved.map(entry => (
                <div key={entry.name} className="flex items-center gap-3 border-b border-paper-line py-1">
                  <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left text-xs hover:underline" onClick={() => reuse(entry.colors)}>
                    <span className="w-20 shrink-0 pt-1"><Swatches colors={[entry.colors.background, entry.colors.foreground, entry.colors.accent, ...entry.colors.stages ?? [], entry.colors.focus]} /></span>
                    <span className="truncate">{entry.name}</span>
                  </button>
                  <button type="button" aria-label={"Remove " + entry.name} onClick={() => storePalettes(saved.filter(item => item !== entry), "Palette removed.")}
                    className="h-8 w-8 rounded-full text-ink-muted hover:bg-paper">×</button>
                </div>
              ))}
            </div>
            {note && <p className="text-xs leading-5 text-ink-muted">{note}</p>}
          </fieldset>
        </div>
        {error && <div role="alert" className="border-t border-paper-line px-5 pt-3 text-sm text-coral-deep">{error}</div>}
        <footer className="flex items-center justify-between gap-2 border-t border-paper-line px-5 py-3.5 sm:px-7">
          <button type="button" disabled={busy} onClick={() => { setDraftTemplate(template); change({}, false); }} className="text-xs font-medium text-ink-soft hover:underline">Reset to default</button>
          <button type="button" disabled={busy} className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-paper hover:opacity-90 disabled:opacity-50" onClick={apply}>
            {busy ? "Saving…" : sample ? "Apply to sample" : "Apply to story"}
          </button>
        </footer>
      </div>
    </dialog>
  );
}

function Swatches({ colors }: { colors: (string | undefined)[] }) {
  return (
    <span aria-hidden className="mb-1 flex h-5 overflow-hidden rounded-md ring-1 ring-black/10">
      {colors.map((color, index) => color && (
        <span key={index} className={`flex-1 ${color === "transparent" ? "color-preview-grid" : ""}`} style={{ backgroundColor: color }} />
      ))}
    </span>
  );
}
