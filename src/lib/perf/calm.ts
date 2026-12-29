// Fetching ahead, only while nobody waits for anything: the landscape is up, no quiz or exam is open, the tab is seen, and the visitor's phone does not save data.
import { behind } from "@/lib/flight/hold";

/** A device that never draws the landscape counts as calm after this. */
const LONGEST_MS = 20_000;
const LOOK_MS = 500;

/** The visitor asked their phone to save data. */
export const saving = () =>
  (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

const idle = (run: () => void) =>
  typeof requestIdleCallback === "function"
    ? requestIdleCallback(run, { timeout: 2000 })
    : setTimeout(run, 0);

/** Runs `steps` one after another, each at a calm moment. Returns the way to stop. */
export function whenCalm(steps: readonly (() => Promise<unknown>)[]): () => void {
  if (saving()) return () => {};
  const from = performance.now();
  let timer: ReturnType<typeof setTimeout>;
  let over = false;
  const calm = () =>
    !document.hidden &&
    !behind("cover") &&
    (performance.now() - from > LONGEST_MS || !!document.querySelector(".kp-place[data-painted]"));
  const next = (i: number) => {
    if (over || i >= steps.length) return;
    timer = setTimeout(() => {
      if (!calm()) return next(i);
      idle(() => {
        if (over) return;
        // one that fails is fetched again when it is needed
        steps[i]().then(
          () => next(i + 1),
          () => next(i + 1)
        );
      });
    }, LOOK_MS);
  };
  next(0);
  return () => {
    over = true;
    clearTimeout(timer);
  };
}

/** Puts files in the browser's own store, behind everything else it fetches. */
export const keepFiles = (files: readonly string[]) => () =>
  Promise.all(
    files.map(async (src) => {
      const got = await fetch(src, { priority: "low" } as RequestInit);
      await got.arrayBuffer();
    })
  );
