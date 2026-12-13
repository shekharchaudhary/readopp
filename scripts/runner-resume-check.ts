import assert from "node:assert/strict";
import {
  enqueueJob,
  registerJobRunner,
  startRunner,
} from "../lib/pipeline/runner";

async function main() {
  let runs = 0;
  let secondRunFinished = false;
  let releaseFirst: (() => void) | undefined;
  const firstRunStarted = new Promise<void>((resolve) => {
    registerJobRunner(async () => {
      runs += 1;
      if (runs === 1) {
        resolve();
        await new Promise<void>((release) => {
          releaseFirst = release;
        });
      } else {
        await new Promise((resolve) => setTimeout(resolve, 10));
        secondRunFinished = true;
      }
    });
  });

  startRunner();
  const first = enqueueJob("approval-race");
  assert.equal(enqueueJob("approval-race"), first);
  await firstRunStarted;

  // Simulate approval arriving after brief.ready is visible but before the
  // runner's first invocation has returned.
  const resumed = enqueueJob("approval-race", { requeueIfRunning: true });
  assert.equal(resumed, first);
  releaseFirst?.();

  await resumed;
  assert.ok(secondRunFinished, "waitUntil must cover the approval handoff");

  if (runs !== 2) {
    throw new Error(`Expected one resumed run, received ${runs}.`);
  }

  let active = 0;
  let peak = 0;
  let finished = 0;
  registerJobRunner(async () => {
    active += 1;
    peak = Math.max(peak, active);
    await new Promise((resolve) => setTimeout(resolve, 20));
    active -= 1;
    finished += 1;
  });
  await Promise.all(Array.from({ length: 8 }, (_, i) => enqueueJob(`bounded-${i}`)));
  if (peak !== 2 || finished !== 8) throw new Error(`Bounded runner failed: peak=${peak}, finished=${finished}`);
  console.log("✓ eight queued jobs drain with at most two concurrent runners");
  console.log("✓ approval handoff requeues exactly once while the first run exits");
}

const deadline = setTimeout(() => { throw new Error("Job runner stalled"); }, 2_000);
void main().finally(() => clearTimeout(deadline));
