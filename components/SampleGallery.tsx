"use client";

import { useState } from "react";

type Sample = {
  name: string;
  label: string;
  title: string;
  note: string;
  color: string;
  art: React.ReactNode;
  points: [number, number, string, string][];
};

// The coordinates are percentages of each 400 × 260 illustration.
const samples: Sample[] = [
  {
    name: "Iceberg", label: "Metaphor · iceberg", color: "#124869",
    title: "What a launch hides",
    note: "Use an iceberg to show the work behind a visible result.",
    points: [
      [51, 24, "What ships", "A reader opens the app and sees a single button to save an article."],
      [36, 57, "What makes it work", "Behind that button, a parser strips out ads and finds the article."],
      [57, 76, "What took the time", "The team tested broken links, duplicate articles and pages that never finish loading."],
    ],
    art: <>
      <rect width="400" height="260" fill="#dbf1fa"/>
      <circle cx="315" cy="56" r="31" fill="#ffb257"/>
      <path fill="#9dd2eb" d="M0 76L47 41L96 83L127 60L201 99L301 88L371 58L400 77V115H0Z"/>
      <path fill="#fff" d="M0 76L47 41L76 66L49 57L40 65L33 61ZM345 71L371 58L396 76L376 70L368 75L365 67Z"/>
      <path fill="#146c91" d="M0 103Q75 92 168 103T400 99V260H0Z"/>
      <path fill="#13517c" d="M0 140Q170 189 400 128V260H0Z"/>
      <path fill="#123956" d="M0 211Q80 253 228 218T400 192V260H0Z"/>
      <path fill="#fff" d="M100 103L141 73L157 75L202 16L244 65L256 64L301 104Z"/>
      <path fill="#aedcf7" d="M100 103L141 73L136 90L157 75L153 103ZM202 16L210 72L190 102L245 103L230 76L244 65ZM256 64L301 104H260Z"/>
      <path fill="#78c2ef" d="M202 16L244 65L219 52L210 72ZM153 103L182 60L164 103Z"/>
      <path fill="#7ddfea" d="M98 103H302L284 168L231 236L153 219L112 161Z"/>
      <path fill="#35adc9" d="M98 103L154 153L190 103L231 236L153 219L112 161ZM245 103L284 168L302 103Z"/>
      <path fill="#287fad" d="M112 161L154 153L153 219ZM154 153L231 236L153 219ZM245 103L231 236L284 168Z"/>
      <path fill="#baf5f6" d="M98 103L154 153L135 103ZM190 103L222 166L245 103Z"/>
      <path fill="none" stroke="#e3fbff" strokeWidth="2" d="M0 103H336M346 103H392M19 114H119M243 111H314M55 122H83M308 123H372"/>
      <path fill="#164765" d="M70 31q9 -1 14 3q6 -8 17 -8q-10 4 -16 14Q83 35 70 31M105 45q7 -2 10 1q5 -6 13 -5q-8 3 -12 10Z"/>
    </>,
  },
  {
    name: "Mountain", label: "Metaphor · mountain", color: "#6f302b",
    title: "Training a language model",
    note: "Mark the milestones of a difficult project along a climb.",
    points: [
      [24, 80, "Pretraining", "The model learns patterns by predicting the next token in a large collection of text."],
      [55, 61, "Fine-tuning", "Worked examples teach the model how to follow instructions."],
      [59, 26, "Learning from feedback", "People compare answers. Their choices help guide further training."],
    ],
    art: <>
      <rect width="400" height="260" fill="#ffe4bd"/>
      <circle cx="85" cy="73" r="45" fill="#ff8651"/>
      <path fill="#fff7dc" d="M10 65Q17 56 42 56Q56 29 77 58Q89 51 113 65ZM297 44Q326 42 331 33Q353 14 364 38L391 44Z"/>
      <path fill="#f5b677" d="M0 150L97 85L168 151L268 145L362 62L400 115V260H0Z"/>
      <path fill="#ce7352" d="M0 109L113 180L237 43L293 142L337 110L400 149V260H0Z"/>
      <path fill="#994547" d="M237 43L223 125L252 172L207 244L350 255L293 142ZM0 109L124 201L0 177Z"/>
      <path fill="#fffcdf" d="M237 43L165 123L205 96L205 114L228 93L250 116L248 96L279 117Z"/>
      <path fill="#ffd2ab" d="M237 43L228 93L250 116L248 96L279 117Z"/>
      <path fill="#75333d" d="M0 176L102 217L177 185L215 225L302 167L339 189L400 127V260H0Z"/>
      <path d="M60 265Q145 241 96 209T186 171Q271 162 203 140T237 65" fill="none" stroke="#ffecae" strokeWidth="3" strokeDasharray="4 6" strokeLinecap="round"/>
      <path stroke="#57233b" strokeWidth="2" d="M237 47V12"/><path fill="#da4421" d="M238 12L266 21L238 28Z"/>
      <path fill="#452337" d="M0 207L64 260H0ZM400 184L233 260H400Z"/>
      {[12,26,298,314,336,352,387].map((x,i) => <path key={x} transform={`translate(${x} ${x < 40 ? 240 : 261 - (x - 280) * .52}) scale(${i%2 ? .86 : 1.3})`} fill="#452337" d="M0 -52L-9 -20L-6 -22L-14 3H14L6 -22L9 -20Z"/>)}
    </>,
  },
  {
    name: "Confluence", label: "Metaphor · confluence", color: "#164835",
    title: "Three sources, one story",
    note: "Follow separate streams of evidence to a shared conclusion.",
    points: [
      [16, 22, "Interviews", "Commuters say they avoid cycling because a busy junction feels unsafe."],
      [52, 18, "Map", "The bike lane ends just before the junction."],
      [85, 32, "Traffic counts", "Fewer cyclists use the junction than the protected lane a block away."],
      [55, 76, "The story", "All three sources point to a gap in the bike route. What would it take to close it?"],
    ],
    art: <>
      <rect width="400" height="260" fill="#d6e6a0"/>
      <path fill="#a8cd79" d="M0 0H156Q85 81 166 135T286 260H0ZM281 0H400V260L211 226Q384 167 294 130T281 0Z"/>
      <path fill="#73ac67" d="M0 51Q62 72 72 127T176 203L128 260H0ZM400 142Q299 138 303 210L234 260H400Z"/>
      <path fill="#31835f" d="M0 140Q23 178 89 191T87 260H0ZM400 198Q330 212 313 260H400Z"/>
      <g stroke="#f2f1bd" strokeWidth="28" fill="none">
        <path d="M-10 0C101 23 52 112 204 148M229 -12C164 63 258 68 204 148M403 30C322 58 373 136 204 148"/>
        <path strokeWidth="58" d="M204 145C206 207 311 176 144 270"/>
      </g>
      <g stroke="#56cacc" strokeWidth="18" fill="none">
        <path d="M-10 0C101 23 52 112 204 148M229 -12C164 63 258 68 204 148M403 30C322 58 373 136 204 148"/>
        <path strokeWidth="46" d="M204 145C206 207 311 176 144 270"/>
      </g>
      <path stroke="#178a9c" strokeWidth="9" fill="none" d="M224 165C246 190 296 185 137 270"/>
      {[[25,99],[39,116],[119,48],[140,65],[155,35],[291,84],[306,67],[366,180],[337,202],[80,205],[102,218],[50,194]].map(([x,y]) =>
        <g key={x} transform={`translate(${x} ${y})`}><ellipse rx="15" ry="9" fill="#1a593b" transform="translate(5 6) rotate(30)"/><circle r="11" fill="#47905d"/><path fill="#83b850" d="M-11 0A11 11 0 0 1 8 -8Z"/></g>)}
    </>,
  },
  {
    name: "Device", label: "Annotated hero · device", color: "#483578",
    title: "What happens when you tap send?",
    note: "Pin each step to a familiar part of the screen.",
    points: [
      [70, 80, "Tap send", "The app puts your message in a queue and shows it in the conversation."],
      [63, 12, "Connect", "The phone sends the message over the network and retries if the connection drops."],
      [66, 53, "Store", "The server saves the message and forwards it to the recipient."],
      [46, 65, "Confirm", "The app marks the message as sent when the server acknowledges it."],
    ],
    art: <>
      <rect width="400" height="260" fill="#e5defb"/>
      <circle cx="200" cy="155" r="154" fill="#c2adef"/>
      <circle cx="200" cy="155" r="124" fill="#a78de4"/>
      <rect x="114" y="10" width="172" height="279" rx="30" fill="#322758"/>
      <rect x="121" y="17" width="158" height="273" rx="24" fill="#fffaff"/>
      <rect x="177" y="23" width="46" height="10" rx="5" fill="#322758"/>
      <circle cx="146" cy="57" r="12" fill="#ff9668"/>
      <path stroke="#c9c4d5" strokeWidth="6" strokeLinecap="round" d="M169 57H212M153 206H213"/>
      <path fill="#e6def8" d="M134 82h97v39H134l4 -6z"/>
      <path fill="#7152b8" d="M169 131h95v25l4 6h-99z"/>
      <path stroke="#9784c8" strokeLinecap="round" strokeWidth="5" d="M144 94H213M144 106H186"/>
      <path stroke="#fff" strokeLinecap="round" strokeWidth="5" d="M181 146H241"/>
      <path fill="none" stroke="#7152b8" strokeWidth="2" d="M196 171l4 4 7 -8M203 171l4 4 7 -8"/>
      <circle cx="250" cy="206" r="15" fill="#7152b8"/>
      <path d="M243 206L250 199L257 206M250 199V214" fill="none" stroke="white" strokeWidth="2"/>
      <path fill="#ff9559" d="M58 77L64 98L85 104L64 110L58 131L52 110L31 104L52 98ZM334 144L338 158L352 162L338 166L334 180L330 166L316 162L330 158Z"/>
    </>,
  },
];

function Illustration({ sample }: { sample: Sample }) {
  const [index, setIndex] = useState(0);
  const [, , label, detail] = sample.points[index];
  return (
    <article className="sample-story" data-motion-item style={{ "--scene-ink": sample.color } as React.CSSProperties}>
      <div className="sample-scene" role="group" aria-label={sample.name + " annotations"}>
        <svg viewBox="0 0 400 260" aria-hidden="true">{sample.art}</svg>
        {sample.points.map(([x, y, name], i) => (
          <button key={name} type="button" style={{ left: x + "%", top: y + "%" }}
            aria-pressed={index === i} aria-label={`${i + 1}. ${name}`} onClick={() => setIndex(i)}
            onPointerEnter={event => { if (event.pointerType === "mouse") setIndex(i); }}
            onFocus={() => setIndex(i)}>{i + 1}</button>
        ))}
      </div>
      <div className="sample-caption">
        <p className="sample-label">{sample.name}</p>
        <h3>{sample.title}</h3>
        <p>{sample.note}</p>
      </div>
      <div className="sample-detail">
        <div aria-live="polite" aria-atomic="true">
          <strong>{index + 1} / {sample.points.length} · {label}</strong>
          <div className="sample-notes">
            {sample.points.map(([, , name, body]) => (
              <p key={name} aria-hidden={body !== detail}>{body}</p>
            ))}
          </div>
        </div>
        <button type="button" aria-label={`Next ${sample.name} annotation`} onClick={() => setIndex((index + 1) % sample.points.length)}>→</button>
      </div>
    </article>
  );
}

export function SampleGallery() {
  const [selected, setSelected] = useState<string | null>(null);
  const visible = selected ? samples.filter(sample => sample.name === selected) : samples;
  return (
    <section id="metaphors" className="sample-section" aria-labelledby="metaphor-title">
      <p className="sample-label">Visual metaphors</p>
      <h2 id="metaphor-title">Give an idea a shape.</h2>
      <p>Choose a scene, then hover over or tap a number to read the story.</p>
      <div className="sample-filters flex flex-wrap gap-2" role="group" aria-label="Filter example layouts">
        <button type="button" aria-pressed={!selected} onClick={() => setSelected(null)}>All examples</button>
        {samples.map(sample => <button key={sample.name} type="button" aria-pressed={selected === sample.name}
          aria-label={sample.label} onClick={() => setSelected(sample.name)}>{sample.name}</button>)}
      </div>
      <p className="sr-only" role="status">{visible.length} {visible.length === 1 ? "example" : "examples"}</p>
      <div className="sample-scenes">
        {visible.map(sample => <Illustration key={sample.name} sample={sample} />)}
      </div>
    </section>
  );
}
