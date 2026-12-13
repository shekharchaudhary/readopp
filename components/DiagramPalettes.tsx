"use client";

import { useEffect, useRef, useState } from "react";
import { DIAGRAM_PALETTES, PALETTE_FAMILIES, type DiagramPalette } from "@/lib/shared/diagramPalettes";

interface Props {
  selected: DiagramPalette;
  onSelect: (palette: DiagramPalette) => void;
}

const filters = ["All", ...PALETTE_FAMILIES, "Saved"] as const;
type Filter = typeof filters[number];
type PaletteId = DiagramPalette["id"];
const savedKey = "readopp.diagram.favorites";

function loadFavorites(): PaletteId[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(savedKey) ?? "[]");
    if (Array.isArray(ids)) return DIAGRAM_PALETTES.filter(p => ids.includes(p.id)).map(p => p.id);
  } catch {
    // Browsing and saving for this session still work if storage is unavailable.
  }
  return [];
}

export function DiagramPalettes({ selected, onSelect }: Props) {
  const [filter, setFilter] = useState<Filter>("All");
  const [favorites, setFavorites] = useState<PaletteId[]>([]);
  const [temporary, setTemporary] = useState(false);
  const saved = favorites.includes(selected.id);

  // The sample color editor can switch palettes while this filter stays mounted.
  const previousId = useRef(selected.id);
  useEffect(() => {
    if (previousId.current === selected.id) return;
    previousId.current = selected.id;
    if (filter === "Saved" ? !saved : filter !== "All" && filter !== selected.family) setFilter("All");
  }, [filter, saved, selected]);

  useEffect(() => {
    setFavorites(loadFavorites());
    const sync = (event: StorageEvent) => {
      if (event.key === savedKey || event.key === null) setFavorites(loadFavorites());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function matching(value: Filter) {
    if (value === "All") return DIAGRAM_PALETTES;
    return DIAGRAM_PALETTES.filter(p => value === "Saved" ? favorites.includes(p.id) : p.family === value);
  }

  function show(value: Filter) {
    setFilter(value);
    const options = matching(value);
    if (options.length && !options.some(p => p.id === selected.id)) onSelect(options[0]);
  }

  function toggleFavorite() {
    const next = saved ? favorites.filter(id => id !== selected.id) : [...favorites, selected.id];
    setFavorites(next);
    if (filter === "Saved" && saved) {
      const remaining = DIAGRAM_PALETTES.find(p => next.includes(p.id));
      if (remaining) onSelect(remaining);
      else setFilter("All");
    }
    try {
      localStorage.setItem(savedKey, JSON.stringify(next));
      setTemporary(false);
    } catch {
      setTemporary(true);
    }
  }

  const visible = matching(filter);
  const action = saved ? `Remove ${selected.name} from saved palettes` : `Save ${selected.name} to this browser`;
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-x-2 border-b border-paper-line">
        <div role="group" aria-label="Filter palettes" className="flex min-w-0 flex-wrap gap-x-3 sm:gap-x-5">
          {filters.map(value => (
            <button type="button" key={value} aria-pressed={filter === value} onClick={() => show(value)}
              className={`min-h-10 shrink-0 border-b-2 text-[10px] font-medium min-[400px]:text-[11px] sm:text-xs ${
                filter === value ? "border-ink text-ink" : "border-transparent text-ink-muted hover:text-ink"
              }`}>
              {value}
              {value === "Saved" && favorites.length > 0 && (
                <span className="ml-1 hidden tabular-nums text-ink-soft min-[420px]:inline">{favorites.length}</span>
              )}
            </button>
          ))}
        </div>
        <button type="button" aria-label={action} title={action} onClick={toggleFavorite}
          className="inline-flex min-h-10 min-w-9 shrink-0 items-center justify-center gap-1.5 text-xs font-medium text-ink-soft hover:text-ink">
          <svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" strokeWidth="1.8"
            fill={saved ? "currentColor" : "none"} strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20.5 4.2 13C-2 6.8 6.6-.7 12 5.9 17.4-.7 26 6.8 19.8 13Z" />
          </svg>
          <span className="hidden md:inline">{saved ? "Saved" : "Save"} {selected.name}</span>
        </button>
      </div>
      {temporary && <p role="status" className="mb-2 text-xs text-ink-muted">Favorites are available until you leave this view. Browser storage is unavailable.</p>}
      {visible.length === 0 ? (
        <p role="status" className="flex min-h-12 items-center text-xs text-ink-soft sm:min-h-16">
          Tap the heart to save {selected.name} here in this browser.
        </p>
      ) : (
        <PaletteGrid palettes={visible} selected={selected} onSelect={onSelect} />
      )}
    </div>
  );
}

/** Keep the same six groups and swatches in the gallery, template picker and color editor. */
export function PaletteGrid({ palettes = DIAGRAM_PALETTES, selected, onSelect, compact = false }: {
  palettes?: readonly DiagramPalette[];
  selected?: DiagramPalette;
  onSelect: Props["onSelect"];
  compact?: boolean;
}) {
  const groups = PALETTE_FAMILIES.map(family => ({
    family, items: palettes.filter(p => p.family === family),
  })).filter(group => group.items.length);
  return (
    <div role="group" aria-label={compact ? "Color palettes" : "Diagram color palette"}
      className={`grid gap-x-6 gap-y-3 ${!compact && groups.length > 1 ? "md:grid-cols-2" : ""}`}>
      {groups.map(({ family, items }) => (
        <div key={family} role="group" aria-label={family} className="min-w-0">
          <p className="mb-1.5 text-[11px] font-semibold text-ink-soft">{family}</p>
          <div className="grid grid-cols-5 gap-1 min-[375px]:gap-1.5">
            {items.map(palette => {
              const active = selected?.id === palette.id;
              const neon = family === "Neon";
              return (
                <button key={palette.id} type="button" aria-label={palette.name} aria-pressed={active}
                  onClick={() => onSelect(palette)}
                  className={`min-h-11 min-w-0 rounded-lg border py-1.5 transition-colors focus-visible:outline-offset-2 ${
                    active ? "border-ink text-ink ring-1 ring-ink" : "border-paper-line text-ink-soft hover:border-ink-muted"
                  }`}>
                  <span aria-hidden className={`mx-[3px] mb-1 flex h-4 overflow-hidden rounded min-[375px]:mx-1 ${neon ? "items-center justify-between gap-0.5" : ""}`}>
                    {[...palette.stages, palette.focus].map(color =>
                      <span key={color} className={neon ? "aspect-square min-w-0 max-w-4 flex-1 rounded-full ring-1 ring-inset ring-black/10" : "flex-1"} style={{ backgroundColor: color }} />
                    )}
                  </span>
                  <span className="block text-[9px] font-medium leading-3 min-[375px]:text-[10px] lg:text-[11px]">{palette.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
