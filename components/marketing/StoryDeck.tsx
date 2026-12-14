"use client";

import { useId, useRef, useState } from "react";

const pages = [
  { title: "The art of paying attention.", label: "Field notes", body: "" },
  { title: "Start with one question.", label: "Before you read", body: "Write down what you want to understand. Let that question guide what you highlight." },
  { title: "Give the page some quiet.", label: "While you read", body: "Put your phone in another room. Keep just the article and a blank page in front of you." },
  { title: "Close the book. What stuck?", label: "After you read", body: "Explain one idea in your own words. The part you struggle to explain is worth a second look." },
];

// Repeated silhouettes give the printed cover a detailed forest at every size.
export function Landscape() {
  const fir = useId();
  const swift = useId();
  return (
    <svg className="deck-landscape" viewBox="0 0 440 324" aria-hidden="true">
      <defs>
        <path id={fir} d="M0 0l-3 17 2-1-6 17 3-1-7 17 5-1-8 18 8-4-8 18 12-4v12h4V76l12 4-8-18 8 4-8-18 5 1-7-17 3 1-6-17 2 1Z" />
        <path id={swift} d="M0 1Q9 -1 16 5Q21 -2 35 0Q24 1 16 10Q10 3 0 1" />
      </defs>
      <circle className="deck-sun" cx="307" cy="108" r="83" fill="#ff7847" />
      <g className="deck-birds" fill="#143e31">
        <use href={"#" + swift} transform="translate(160 60) rotate(-13) scale(.92)" />
        <use href={"#" + swift} transform="translate(206 39) rotate(9) scale(.62)" />
        <use href={"#" + swift} transform="translate(203 75) rotate(-8) scale(.45)" />
      </g>
      <path fill="#cada88" d="M0 55Q69 86 146 126Q174 139 232 144L440 96V324H0Z" />
      <path fill="#92bb79" d="M0 157C84 151 133 137 205 130S391 64 440 73V324H0Z" />
      <path fill="#609b75" d="M0 91C58 91 88 137 202 150S370 168 440 179V324H0Z" />
      <path fill="#2b7661" d="M440 103C359 106 326 151 222 163L0 187V324H440Z" />
      <path fill="#9fca86" d="M0 148C168 167 237 193 440 218V324H0Z" />
      <path fill="#ffefbe" d="M244 161C161 171 186 181 241 190S332 208 223 234S159 295 245 324H385C186 251 298 245 313 219S267 191 226 182S219 167 244 161Z" />
      <g fill="#105546">
        <path d="M0 163Q62 170 202 232L0 309ZM440 151Q364 178 295 237L440 280Z" />
        {Array.from({ length: 36 }, (_, i) => {
          const j = i % 18;
          const x = i < 18 ? j * 10 : 445 - j * 7;
          const y = (i < 18 ? 164 : 152) + j * 3.8;
          const s = (1 - j / 22) * (.32 + ((i * 7) % 11) * .046);
          return <use key={i} href={"#" + fir} transform={`translate(${x} ${y - s * 67}) scale(${s})`} />;
        })}
      </g>
      <g fill="#07392e">
        <path d="M0 200Q104 229 215 324H0ZM440 191Q354 227 300 324H440Z" />
        {[[4,63,2.3],[48,107,1.94],[78,166,1.25],[105,194,1.02],[126,238,.7],[340,229,.84],[370,158,1.75],[403,121,2],[432,27,2.83]].map(([x,y,s]) =>
          <use key={x} href={"#" + fir} transform={`translate(${x} ${y}) scale(${s})`} />)}
      </g>
    </svg>
  );
}

export function StoryDeck() {
  const [current, setCurrent] = useState(0);
  const start = useRef<{clientX: number; clientY: number} | null>(null);
  const move = (delta: number) => setCurrent(i => (i + delta + pages.length) % pages.length);

  return (
    <section className="story-deck landing-enter landing-enter-3" aria-label="Sample visual story" aria-roledescription="carousel"
      onKeyDown={event => {
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault();
          move(event.key === "ArrowRight" ? 1 : -1);
        }
      }}>
      <div className="deck-stack" onTouchStart={e => { start.current = e.touches.length === 1 ? e.touches[0] : null; }}
        onTouchCancel={() => { start.current = null; }}
        onTouchEnd={e => {
          if (start.current === null) return;
          const dx = e.changedTouches[0].clientX - start.current.clientX;
          const dy = e.changedTouches[0].clientY - start.current.clientY;
          if (Math.abs(dx) > Math.max(50, Math.abs(dy))) move(dx < 0 ? 1 : -1);
          start.current = null;
        }}>
        <div className="deck-sheet deck-back" aria-hidden="true" />
        <div className="deck-sheet deck-middle" aria-hidden="true" />
        <div className="deck-sheet deck-front" data-page={current} aria-live="polite" aria-atomic="true">
          <article key={current}>
            <div className="deck-meta"><span>{pages[current].label}</span><span>0{current + 1} / 0{pages.length}</span></div>
            <h2>{pages[current].title}</h2>
            {pages[current].body && <p>{pages[current].body}</p>}
          </article>
          <Landscape />
        </div>
      </div>
      <div className="deck-controls">
        {[-1, 1].map(delta => <button key={delta} type="button" aria-label={delta === 1 ? "Next story panel" : "Previous story panel"} onClick={() => move(delta)}>
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{transform: delta < 0 ? "rotate(180deg)" : undefined}}><path d="M3 12h17m-6-6 6 6-6 6"/></svg>
        </button>)}
        <span>Sample story</span>
        <div aria-hidden="true">{pages.map((page,i) => <i key={page.label} data-selected={current === i}/>)}</div>
      </div>
    </section>
  );
}
