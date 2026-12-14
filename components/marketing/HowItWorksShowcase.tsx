"use client";

import { useRef, useState } from "react";
import { WorkflowTextRegion, WorkflowRevealText } from "./WorkflowTextEffects";
import { StoryWalkthrough } from "./StoryWalkthrough";

const steps = [
  {
    title: "Add your source",
    body: "Paste a public link or upload a file. Readopp finds the key passages in your source.",
  },
  {
    title: "Review the brief",
    body: "Choose who you’re writing for and refine the main idea before Readopp drafts the panels.",
  },
  {
    title: "Design and share",
    body: "Edit the text, try a template, and pick your colors. Download the panels as images or a short video.",
  },
];

export function HowItWorksShowcase() {
  const [step, setStep] = useState(0);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  return (
    <div className="walkthrough">
      <WorkflowTextRegion>
        <p className="landing-label">How it works</p>
        <h2 id="workflow-title" data-workflow-ink className="workflow-ink-heading">
          From notes to a carousel.
        </h2>
        <p data-workflow-ink className="workflow-ink-summary">
          Try it with sample notes. Pick a passage and turn it into a cover.
        </p>
        <ol className="workflow-steps">
          {steps.map(({ title, body }, i) => (
            <li key={title}>
              <button
                type="button"
                className="process-step"
                ref={node => { buttons.current[i] = node; }}
                tabIndex={step === i ? 0 : -1}
                aria-pressed={step === i}
                aria-controls="workflow-example"
                onKeyDown={event => {
                  const direction = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
                  if (!direction) return;
                  event.preventDefault();
                  buttons.current[(i + direction + steps.length) % steps.length]?.focus();
                }}
                onPointerEnter={event => {
                  if (event.pointerType === "mouse") setStep(i);
                }}
                onFocus={() => setStep(i)}
                onClick={() => setStep(i)}
              >
                <span className="step-number" aria-hidden>0{i + 1}</span>
                <span className="step-title"><WorkflowRevealText text={title} active={step === i} /></span>
                <span className="step-body">{body}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="mobile-step-body">{steps[step].body}</p>
      </WorkflowTextRegion>
      <StoryWalkthrough step={step} onStep={setStep} />
    </div>
  );
}
