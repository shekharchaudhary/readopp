"use client";

import { useRef, useState } from "react";
import { Landscape } from "./StoryDeck";

const passages = [
  {
    quote: "I remember more when I start reading with one question in mind.",
    title: "Start with one question.",
  },
  {
    quote: "I leave my phone in another room so I can stay with the page.",
    title: "Give the page some quiet.",
  },
  {
    quote: "After I close the book, I try to explain one idea in my own words.",
    title: "Close the book. What stuck?",
  },
];

const palettes = ["Meadow", "Dusk", "Peach"];
const labels = ["Reading notes", "Story brief", "Cover preview"];

export function StoryWalkthrough({ step, onStep }: { step: number; onStep: (step: number) => void }) {
  const [passage, setPassage] = useState(0);
  const [titles, setTitles] = useState(() => passages.map(item => item.title));
  const [palette, setPalette] = useState(0);
  const title = titles[passage].trim() || passages[passage].title;
  const theme = palettes[palette];
  const scenes = useRef<HTMLDivElement>(null);

  function navigate(next: number, keyboard: boolean) {
    onStep(next);
    if (keyboard) requestAnimationFrame(() => {
      scenes.current?.querySelector<HTMLElement>('[aria-hidden="false"] :is(input, button[aria-pressed="true"])')?.focus();
    });
  }

  return (
    <div id="workflow-example" data-step={step + 1} className="workflow-example">
      <div className="demo-paper">
        <div className="demo-header" aria-live="polite">
          <span>
            <svg width="18" height="20" viewBox="0 0 20 22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
              <path d="M3 2h9l5 5v13H3zM12 2v5h5M6 11h8M6 15h6"/>
            </svg>
            {labels[step]}
          </span>
          <span>Step {step + 1} of 3</span>
        </div>
        {/* Keep all three scenes mounted for reversible crossfades. */}
        <div className="demo-scenes" ref={scenes}>
          <div className="demo-scene" aria-hidden={step !== 0}>
            <h3>How I stay focused</h3>
            <p>Pick a passage to build your story around.</p>
            <div className="demo-passages">
              {passages.map(({ quote }, i) => (
                <button type="button" key={quote} aria-pressed={passage === i} tabIndex={step === 0 ? 0 : -1}
                  onClick={() => setPassage(i)}>
                  <span aria-hidden>{passage === i && "✓"}</span>
                  <span>{quote}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="demo-scene" aria-hidden={step !== 1}>
            <h3>What’s the takeaway?</h3>
            <p>Edit the suggested headline for your cover.</p>
            <blockquote>“{passages[passage].quote}”</blockquote>
            <label htmlFor="demo-headline">Cover headline</label>
            <input id="demo-headline" type="text" maxLength={40} autoComplete="off" tabIndex={step === 1 ? 0 : -1}
              value={titles[passage]} placeholder={passages[passage].title}
              onChange={event => setTitles(titles.map((item, i) => i === passage ? event.target.value : item))} />
          </div>
          <div className="demo-scene demo-design" aria-hidden={step !== 2}>
            <div className="demo-cover" data-theme={theme}>
              <div>
                <span>Field notes</span>
                <h3 style={{ fontSize: title.length > 28 ? "6cqw" : "7.6cqw" }}>{title}</h3>
              </div>
              <Landscape />
            </div>
            <div className="demo-palettes" role="group" aria-label="Cover colors">
              <span>{theme}</span>
              {palettes.map((name, i) => (
                <button type="button" key={name} aria-label={name} title={name} data-theme={name}
                  aria-pressed={palette === i} tabIndex={step === 2 ? 0 : -1} onClick={() => setPalette(i)} />
              ))}
            </div>
          </div>
        </div>
        <div className="demo-nav">
          {step === 0 ? <span>Interactive sample</span> :
            <button type="button" onClick={event => navigate(step - 1, event.detail === 0)}>← Back</button>}
          {step === 2 ? <a href="#try" className="landing-button">Create your own →</a> :
            <button type="button" className="landing-button" onClick={event => navigate(step + 1, event.detail === 0)}>
              {step === 0 ? "Review brief →" : "Preview cover →"}
            </button>}
        </div>
      </div>
    </div>
  );
}
