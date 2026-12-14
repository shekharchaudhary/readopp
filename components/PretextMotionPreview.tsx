"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Caveat, Nunito, Oswald, Playfair_Display, Roboto_Slab } from "next/font/google";
import type { PreparedTextWithSegments } from "@chenglou/pretext";

// Keep the extra specimens local to /samples and out of the homepage preload list.
const hand = Caveat({ subsets: ["latin"], weight: "600", preload: false });
const rounded = Nunito({ subsets: ["latin"], weight: "700", preload: false });
const narrow = Oswald({ subsets: ["latin"], weight: "500", preload: false });
const italic = Playfair_Display({ subsets: ["latin"], weight: "500", style: "italic", preload: false });
const slab = Roboto_Slab({ subsets: ["latin"], weight: "500", preload: false });

const faces = [
  { name: "Serif", className: "font-display font-medium", size: 33 },
  { name: "Sans", className: "font-sans font-medium", size: 32 },
  { name: "Mono", className: "font-mono font-medium", size: 29 },
  { name: "Hand", className: hand.className, size: 38 },
  { name: "Slab", className: slab.className, size: 31 },
  { name: "Narrow", className: narrow.className, size: 32 },
  { name: "Rounded", className: rounded.className, size: 33 },
  { name: "Italic", className: italic.className, size: 32 },
];

const COPY = "I took a book to the river. By the time the sun slipped behind the hills, I had read one page three times.";
const LEADING = 40;
const TOP = 36;
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high));

type Typeset = {
  engine: typeof import("@chenglou/pretext");
  prepared: PreparedTextWithSegments;
  face: typeof faces[number];
};

function Hills() {
  return (
    <svg className="type-hills" viewBox="0 0 640 115" aria-hidden="true">
      <path fill="#e8bb65" d="M0 48Q95 0 188 35T395 40Q531 -8 640 18V115H0Z"/>
      <path fill="#a7ba68" d="M0 21Q67 12 176 50T396 54Q512 17 640 43V115H0Z"/>
      <path fill="#568959" d="M0 67Q131 29 277 64T520 57Q600 24 640 28V115H0Z"/>
      <path fill="#ffebac" d="M323 62Q195 71 314 79T273 115H428Q467 88 349 81T343 62Z"/>
      <path fill="#225f47" d="M0 38Q158 62 268 115H0ZM640 48Q523 52 397 115H640Z"/>
      <path fill="#0a4034" d="M0 73Q114 77 214 115H0ZM640 62Q533 85 476 115H640Z"/>
      {[12,45,68,84,108,136,150,524,537,557,574,603,624].map((x,i) => (
        <path key={x} fill="#0a4034" transform={`translate(${x} ${115 - Math.abs(x - 320) * .11}) scale(${[1,.74,.43,.56,.34,.29,.22,.27,.35,.6,.46,1.09,.82][i]})`}
          d="M0 -75L-8 -43L-4 -45L-14 -21L-8 -23L-19 3H19L8 -23L14 -21L4 -45L8 -43Z"/>
      ))}
    </svg>
  );
}

export function PretextMotionPreview() {
  const [copy, setCopy] = useState(COPY);
  const [face, setFace] = useState(faces[0]);
  const specimen = useRef<HTMLSpanElement>(null);
  const [editing, setEditing] = useState(false);
  const [width, setWidth] = useState(540);
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  const [type, setType] = useState<Typeset>();
  const [position, setPosition] = useState({ x: 473, y: 146 });
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ dx: number; dy: number }>();
  const text = copy.trim() || COPY;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => { setReduced(preference.matches); if (preference.matches) setPlaying(false); };
    update();
    preference.addEventListener("change", update);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(svg.current!);
    return () => { observer.disconnect(); preference.removeEventListener("change", update); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function prepare() {
      try {
        const engine = await import("@chenglou/pretext");
        if (cancelled || !specimen.current) return;
        const style = getComputedStyle(specimen.current);
        const font = `${style.fontStyle} ${style.fontWeight} ${face.size}px ${style.fontFamily}`;
        await document.fonts.load(font, text);
        if (!cancelled) {
          setType({ engine, prepared: engine.prepareWithSegments(text, font), face });
          setFailed(false);
        }
      } catch { if (!cancelled) setFailed(true); }
    }
    void prepare();
    return () => { cancelled = true; };
  }, [face, text]);

  // Reserve the space the sun can displace so playback never shifts the controls.
  const rows = useMemo(() => type ? type.engine.layout(type.prepared, width, LEADING).lineCount : 4, [type, width]);
  const radius = Math.min(69, width * .16);
  const height = TOP + Math.max(7, rows + (width < 420 ? 5 : 3)) * LEADING;
  const left = (640 - width) / 2;
  const right = left + width;
  const minY = TOP + radius;
  const maxY = height - radius;
  const minX = Math.max(left, radius + 6);
  const maxX = 640 - minX;
  const x = clamp(position.x, minX, maxX);
  const y = clamp(position.y, minY, maxY);

  useEffect(() => {
    if (!playing || !visible) return;
    const start = performance.now();
    const origin = { x, y };
    let frame = 0;
    function move(time: number) {
      const t = (time - start) / 1000;
      const ease = Math.min(1, t / 1.2);
      const mix = ease * ease * (3 - 2 * ease);
      setPosition({
        x: origin.x + (320 + Math.cos(t * .62) * width * .37 - origin.x) * mix,
        y: origin.y + (minY + (maxY - minY) * (.5 + .48 * Math.sin(t * .96)) - origin.y) * mix,
      });
      frame = requestAnimationFrame(move);
    }
    frame = requestAnimationFrame(move);
    return () => cancelAnimationFrame(frame);
    // Capture the starting coordinates once per play or resize.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, visible, width, maxY, minY]);

  const lines = [];
  let canvasHeight = height;
  if (type && !failed) {
    let cursor = { segmentIndex: 0, graphemeIndex: 0 };
    layout: for (let top = TOP; ; top += LEADING) {
      // Use the closest edge of each line box to keep even ascenders clear.
      const distance = Math.max(0, Math.abs(top + LEADING / 2 - y) - LEADING / 2);
      const cut = Math.sqrt(Math.max(0, (radius + 14) ** 2 - distance ** 2));
      const spans = cut ? [[left, x - cut], [x + cut, right]] : [[left, right]];
      for (const [from, to] of spans) {
        if (to - from < 80) continue;
        const line = type.engine.layoutNextLine(type.prepared, cursor, to - from);
        if (!line) break layout;
        canvasHeight = Math.max(canvasHeight, top + LEADING + 10);
        lines.push(<text key={lines.length} x={from} y={top + 32}>{line.text}</text>);
        cursor = line.end;
      }
    }
  }

  function point(event: React.PointerEvent) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
  }

  function shift(nx: number, ny: number) {
    setPlaying(false);
    setPosition({ x: clamp(nx, minX, maxX), y: clamp(ny, minY, maxY) });
  }

  return (
    <section id="text-motion" className="sample-section" aria-labelledby="text-motion-title">
      <div className="type-heading">
        <div>
          <p className="sample-label">Live typography</p>
          <h2 id="text-motion-title">Let the words flow.</h2>
          <p>Drag the sun or use the arrow keys to wrap the text around it.</p>
        </div>
        <button type="button" className="type-play" disabled={!type || failed || reduced} aria-pressed={playing}
          onClick={() => setPlaying(!playing)}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
            <path d={playing ? "M2 1h4v12H2zM8 1h4v12H8z" : "M2 1L13 7 2 13Z"} />
          </svg>
          {playing ? "Pause animation" : "Play animation"}
        </button>
      </div>
      <div className="type-paper">
        <svg ref={svg} viewBox={`0 0 640 ${canvasHeight}`}
          data-pretext-preview>
          <g fontSize={type?.face.size} className={type?.face.className} aria-hidden="true" fill="#123f32">{lines}</g>
          <g role="button" aria-label="Move sun with arrow keys" tabIndex={0} className="type-sun"
            onKeyDown={event => {
              const delta = { ArrowLeft: [-18,0], ArrowRight: [18,0], ArrowUp: [0,-18], ArrowDown: [0,18] }[event.key];
              if (delta) { event.preventDefault(); shift(x + delta[0], y + delta[1]); }
              if (event.key === "Enter" || event.key === " ") { event.preventDefault(); shift(640 - x, y); }
            }}
            onPointerDown={event => {
              const p = point(event);
              setPlaying(false);
              drag.current = { dx: p.x - x, dy: p.y - y };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={event => {
              if (!drag.current) return;
              const p = point(event);
              shift(p.x - drag.current.dx, p.y - drag.current.dy);
            }}
            onLostPointerCapture={() => { drag.current = undefined; }}>
            <circle cx={x} cy={y} r={radius} fill="#fd753a" />
            <g transform={`translate(${x} ${y}) scale(${radius / 69})`} fill="#123f32">
              <path d="M-49 3Q-29 -2 -20 8Q-7 -5 12 -3Q-8 0 -19 18Q-27 8 -49 3"/>
              <path d="M-2 -22Q9 -24 17 -19Q25 -28 39 -28Q25 -23 18 -12Q10 -20 -2 -22"/>
              <path d="M8 23Q17 20 24 26Q30 19 42 19Q31 22 25 32Q17 25 8 23"/>
            </g>
          </g>
          {(!type || failed) && <text x="48" y="70" fontSize="20" fill="#123f32">{failed ? "Preview unavailable." : "Setting the type…"}</text>}
        </svg>
        <Hills />
        <p className="sr-only">{text}</p>
      </div>
      <div role="group" aria-label="Typeface" className="type-faces">
        {faces.map(option => (
          <button key={option.name} type="button" aria-pressed={face === option} onClick={() => setFace(option)}>
            <span className={option.className} ref={face === option ? specimen : null} aria-hidden="true">Aa</span>
            {option.name}
          </button>
        ))}
      </div>
      <div className="type-tools">
        <label htmlFor="text-motion-width">Text width
          <input id="text-motion-width" type="range" min="260" max="540" step="10" value={width}
            onChange={event => setWidth(Number(event.target.value))} />
          <span>{width} px</span>
        </label>
        <button type="button" className="type-edit" aria-expanded={editing} aria-controls="type-editor"
          onClick={() => setEditing(!editing)}>{editing ? "Done" : "Edit text"}</button>
      </div>
      <div id="type-editor" hidden={!editing}>
        <textarea aria-label="Sample passage" value={copy} placeholder={COPY} maxLength={150}
          onChange={event => setCopy(event.target.value)} />
        <div className="flex justify-between text-xs text-ink-soft">
          <button type="button" className="underline" onClick={() => setCopy(COPY)}>Restore passage</button>
          <span>{copy.length} / 150</span>
        </div>
      </div>
      {reduced && <p className="mt-3 text-xs text-ink-soft" role="status">Reduced motion is on. You can still move the sun by hand.</p>}
    </section>
  );
}
