"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { notifyLibrarySaved } from "@/lib/shared/libraryUpdates";
import { EXPORT_DIMENSIONS } from "@/lib/export/dimensions";
import { sourceLabel } from "@/lib/shared/source";
import type { renderLibraryCover } from "@/lib/templates/libraryCover";

export interface LibraryItem {
  id: string;
  title: string;
  summary: string;
  url: string;
  panelCount: number;
  createdLabel: string;
  preview: Awaited<ReturnType<typeof renderLibraryCover>>;
}

export function LibraryGallery({ initialItems }: { initialItems: LibraryItem[] }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<LibraryItem | null>(null);
  const [removed, setRemoved] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(false);
  const [sort, setSort] = useState("newest");
  const [query, setQuery] = useState("");
  const items = useMemo(() => initialItems.filter(item => !removed.includes(item.id)), [initialItems, removed]);
  const visibleItems = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    const filtered = items.filter((item) =>
      `${item.title} ${item.summary} ${sourceLabel(item.url)}`
        .toLocaleLowerCase()
        .includes(needle),
    );
    return sort === "title" ? [...filtered].sort((a, b) => a.title.localeCompare(b.title)) : sort === "oldest" ? [...filtered].reverse() : filtered;
  }, [items, query, sort]);

  async function deleteStory() {
    if (deleting || !target) return;
    setDeleting(true);
    setError(false);
    try {
      const response = await fetch(`/api/explainers/${encodeURIComponent(target.id)}`, { method: "DELETE" });
      if (!response.ok || !(await response.json()).ok) throw new Error("Delete failed");
      dialog.current?.close();
      setRemoved(ids => [...ids, target.id]);
      notifyLibrarySaved();
      router.refresh();
      requestAnimationFrame(() => search.current?.focus({ preventScroll: true }));
    } catch {
      setError(true);
    } finally {
      setDeleting(false);
    }
  }

  if (!items.length) return <EmptyLibrary />;

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#d8d4ca] pb-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.13em] text-[#8b877f]">
            Saved stories
          </p>
          <p role="status" aria-live="polite" className="mt-2 text-sm text-[#77736c]">
            {visibleItems.length} {visibleItems.length === 1 ? "story" : "stories"}{query ? ` matching “${query}”` : " in your library"}
          </p>
        </div>
        <Link href="/#try" className="inline-flex items-center gap-2 rounded-xl bg-[#30362a] px-4 py-3 text-sm font-semibold text-white hover:bg-[#425337] sm:order-last">
          <span aria-hidden>＋</span> New story
        </Link>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        <label className="sr-only" htmlFor="library-sort">Sort stories</label>
        <select id="library-sort" value={sort} onChange={event => setSort(event.target.value)} className="rounded-xl border border-paper-line bg-surface px-3 py-2.5 text-xs text-ink-soft"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="title">Title A–Z</option></select>
        <label className="relative block w-full sm:w-64">
          <span className="sr-only">Search your library</span>
          <svg aria-hidden viewBox="0 0 20 20" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8c8881]">
            <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="m12.5 12.5 4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            ref={search}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search your stories"
            className="w-full rounded-xl border border-[#d8d4ca] bg-white py-2.5 pl-10 pr-4 text-sm text-[#484848] outline-none transition placeholder:text-[#a19d95] focus:border-[#94b85f] focus:ring-2 focus:ring-[#cce68a]/40"
          />
        </label>
        </div>
      </div>

      {visibleItems.length > 0 ? (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item, index) => (
            <LibraryCard key={item.id} item={item} index={index} onDelete={() => {
              setTarget(item);
              setError(false);
              dialog.current?.showModal();
            }} />
          ))}
        </ul>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#cec9bf] px-6 py-16 text-center">
          <h2 className="text-xl font-bold tracking-[-.03em] text-[#484848]">No matching stories</h2>
          <p className="mt-2 text-sm text-[#77736c]">Try another title, topic, or source.</p>
          <button type="button" onClick={() => setQuery("")} className="mt-4 rounded-lg border border-paper-line px-4 py-2 text-xs text-ink-soft">Clear search</button>
        </div>
      )}
      <dialog ref={dialog} aria-labelledby="delete-story-title" aria-describedby="delete-story-note"
        onCancel={event => { if (deleting) event.preventDefault(); }}
        onClose={() => setTarget(null)}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white p-6 text-[#30362a] shadow-2xl backdrop:bg-black/50">
        <h2 id="delete-story-title" className="text-xl font-bold tracking-tight">Delete this story?</h2>
        <p className="mt-4 break-words font-semibold">{target?.title}</p>
        <p id="delete-story-note" className="mt-2 text-sm leading-6 text-[#635e55]">
          This permanently deletes the story and its saved canvases. Its shared link will stop working. You can’t undo this.
        </p>
        {error && <p role="alert" className="mt-4 text-sm text-red-800">Couldn’t delete this story. Refresh your library or try again.</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-2 text-sm font-semibold">
          <button type="button" disabled={deleting} onClick={() => dialog.current?.close()}
            className="rounded-xl border border-[#dedbd3] px-4 py-3 hover:bg-[#f8f6f0]">Cancel</button>
          <button type="button" disabled={deleting} onClick={deleteStory}
            className="rounded-xl bg-red-700 px-4 py-3 text-white hover:bg-red-800 disabled:opacity-60">
            {deleting ? "Deleting…" : "Delete story"}
          </button>
        </div>
      </dialog>
    </div>
  );
}

function LibraryCard({ item, index, onDelete }: { item: LibraryItem; index: number; onDelete: () => void }) {
  return (
    <li data-motion-item className="library-card group relative overflow-hidden rounded-[22px] border border-[#dedbd3] bg-white" style={{ "--library-index": index } as React.CSSProperties}>
      <Link href={`/e/${item.id}`} className="block h-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7eae3f]">
        <div className="force-light relative aspect-square overflow-hidden bg-white">
          {item.preview ? (
            <LibraryCover preview={item.preview} />
          ) : (
            <TypographicPreview title={item.title} />
          )}
        </div>

        <div className="border-t border-[#ebe8e1] p-5">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.1em] text-[#77736c]">
            <span aria-hidden className="rounded-full border border-[#ebe8e1] px-2 py-1 tabular-nums">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="truncate">{item.preview?.label ?? item.createdLabel}</span>
            <span className="ml-auto shrink-0">{item.panelCount} {item.panelCount === 1 ? "panel" : "panels"}</span>
          </div>
          <h2 className="mt-4 line-clamp-2 text-xl font-bold leading-[1.12] tracking-[-.035em] text-[#484848]">
            {item.title}
          </h2>
          <p className="mt-3 line-clamp-2 text-sm leading-6 text-[#77736c]">{item.summary}</p>
          {item.preview && <p className="mt-3 text-xs text-[#77736c]">{item.createdLabel}</p>}
          <div className="mt-5 flex items-center justify-between border-t border-[#ebe8e1] pt-4 text-xs">
            <span className="min-w-0 truncate pr-3 text-[#8b877f]">{sourceLabel(item.url)}</span>
            <span className="shrink-0 font-bold text-[#648e2e] transition-transform group-hover:translate-x-1">Open story →</span>
          </div>
        </div>
      </Link>
      <button type="button" aria-label={`Delete ${item.title}`} aria-haspopup="dialog" title="Delete story" onClick={onDelete}
        className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full border border-[#dedbd3] bg-white/95 text-[#484848] shadow-sm hover:border-red-200 hover:bg-red-50 hover:text-red-700">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
        </svg>
      </button>
    </li>
  );
}

function LibraryCover({ preview }: { preview: NonNullable<LibraryItem["preview"]> }) {
  const { w, h } = EXPORT_DIMENSIONS[preview.format ?? "square"];
  const container = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = container.current!;
    const resize = new ResizeObserver(([entry]) => {
      setScale(entry.contentRect.width / h);
    });
    const visibility = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        visibility.disconnect();
      }
    }, { rootMargin: "400px" });
    resize.observe(node);
    visibility.observe(node);
    return () => { resize.disconnect(); visibility.disconnect(); };
  }, [h]);

  return (
    <div aria-hidden ref={container} className="pointer-events-none absolute inset-0 overflow-hidden">
      {visible && scale > 0 && (
        <iframe
          key={preview.src ?? "inline"}
          sandbox=""
          tabIndex={-1}
          title={preview.label + " cover"}
          srcDoc={preview.srcDoc}
          src={preview.src}
          className="color-preview-grid block origin-top-left border-0"
          style={{ width: w, height: h, marginLeft: (h - w) * scale / 2, transform: `scale(${scale})` }}
        />
      )}
    </div>
  );
}

function TypographicPreview({ title }: { title: string }) {
  return (
    <div className="flex h-full items-end bg-[#f5f1e9] p-7">
      <div>
        <span className="block h-1 w-9 rounded-full bg-[#7eae3f]" />
        <p className="mt-4 line-clamp-3 max-w-xs text-2xl font-bold leading-[1.02] tracking-[-.045em] text-[#484848]">
          {title}
        </p>
      </div>
    </div>
  );
}

function EmptyLibrary() {
  return (
    <div className="relative overflow-hidden rounded-[28px] border border-[#dedbd3] bg-white px-6 py-16 text-center sm:px-10 sm:py-24">
      <div aria-hidden className="absolute -left-16 -top-20 h-48 w-48 rounded-full bg-[#cce68a]/25 blur-3xl" />
      <div aria-hidden className="absolute -bottom-20 -right-16 h-52 w-52 rounded-full bg-[#eadff0]/50 blur-3xl" />
      <span className="relative mx-auto grid h-12 w-12 rotate-[-5deg] place-items-center rounded-2xl bg-[#cce68a] text-lg font-bold text-[#484848]">R</span>
      <h2 className="relative mt-6 text-3xl font-bold tracking-[-.045em] text-[#484848]">Your library is ready.</h2>
      <p className="relative mx-auto mt-3 max-w-md text-sm leading-6 text-[#77736c]">
        Create your first visual story and it will appear here automatically, ready to edit or publish again.
      </p>
      <Link href="/#try" className="relative mt-7 inline-flex rounded-xl bg-[#484848] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#333]">
        Create your first story →
      </Link>
    </div>
  );
}
