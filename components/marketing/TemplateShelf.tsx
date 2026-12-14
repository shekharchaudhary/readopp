"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

type Design = { name: string; background: string; src: string };

function Print({ design }: { design: Design }) {
  return <Image unoptimized width={1080} height={1080} src={design.src} alt=""
    className="print" style={{ background: design.background }} />;
}

export function TemplateShelf({ designs }: { designs: Design[] }) {
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const shelf = useRef<HTMLDivElement>(null);
  const move = (delta: number) => setIndex(i => (i + delta + designs.length) % designs.length);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const row = shelf.current!;
    const update = () => {
      const start = row.scrollLeft < 2;
      const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2;
      setEdges(old => old.start === start && old.end === end ? old : { start, end });
    };
    const resize = new ResizeObserver(update);
    resize.observe(row);
    row.addEventListener("scroll", update, { passive: true });
    return () => {
      resize.disconnect();
      row.removeEventListener("scroll", update);
    };
  }, []);

  function slide(delta: number) {
    const row = shelf.current!;
    const cards = row.children;
    row.scrollBy({ left: delta * (cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left) });
  }

  return (
    <section id="templates" className="landing-inner template-shelf" aria-labelledby="shelf-title">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="landing-label">Template gallery</p>
          <h2 id="shelf-title">One idea, six designs.</h2>
        </div>
        <div className="shelf-controls">
          <button type="button" disabled={edges.start} aria-label="Previous templates" onClick={() => slide(-1)}>←</button>
          <button type="button" disabled={edges.end} aria-label="Next templates" onClick={() => slide(1)}>→</button>
        </div>
      </div>
      <p className="sr-only">The art of paying attention. Before reading, pick one question. Put your phone away while you read. Afterwards, explain the idea in your own words.</p>
      <div className="print-row" ref={shelf}>
        {designs.map((design, i) => (
          <button key={design.name} aria-label={`Preview ${design.name}`} aria-haspopup="dialog"
            onClick={() => { setIndex(i); dialog.current?.showModal(); }}>
            <Print design={design} />
            <span>{design.name}<span aria-hidden="true">↗</span></span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-7 gap-y-3 text-sm font-semibold">
        <a href="/samples">Explore example stories →</a>
        <a href="/samples#diagrams">Try the color palettes →</a>
      </div>
      <dialog ref={dialog} aria-labelledby="print-title" className="print-dialog" onClick={event => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }} onKeyDown={event => {
        if (event.key === "ArrowRight") move(1);
        if (event.key === "ArrowLeft") move(-1);
      }}>
        <div className="p-4">
          <div className="flex items-center justify-between pb-3">
            <h3 id="print-title" aria-live="polite" className="font-bold">{designs[index].name}</h3>
            <button type="button" aria-label="Close preview" onClick={() => dialog.current?.close()}>×</button>
          </div>
          <Print design={designs[index]} />
          <div className="flex items-center justify-between pt-4">
            <button type="button" aria-label="Previous design" onClick={() => move(-1)}>←</button>
            <span className="text-sm tabular-nums">{index + 1} / {designs.length}</span>
            <button type="button" aria-label="Next design" onClick={() => move(1)}>→</button>
          </div>
        </div>
      </dialog>
    </section>
  );
}
