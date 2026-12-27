// A score and a goal given on a public page (the college scores, a country page), carried into the
// plan-finder so it never asks for them again (founder, 2026-11-25: never the same thing twice; 2026-12-24:
// the search pages lead into the funnel). Kept in this tab only, read once. Never in the address: a score is
// the student's own.
import { okScore } from "@/lib/marketing/lead-rules";
import { keepKnown } from "./known";

const KEY = "karman:finder:from";

export type FromPage = { score?: string; goal?: string };

/** What of this is a real SAT score, as the plan-finder keeps them: typed digits. */
function clean(given: { score?: unknown; goal?: unknown } | null): FromPage {
  const one = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return okScore(s, 400) ? s : undefined;
  };
  const score = one(given?.score);
  const goal = one(given?.goal);
  return {
    ...(score && { score }),
    // a goal never sits below the score the student already has
    ...(goal && (!score || Number(goal) > Number(score)) && { goal }),
  };
}

/** On the way out of the page. */
export function handOver(given: { score?: number | null; goal?: number | null }): void {
  const kept = clean(given);
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // storage refused: the plan-finder asks, as it always has
  }
  keepKnown({ score: kept.score });
}

/** On arrival: once, so a later visit starts fresh. */
export function takeOver(): FromPage {
  try {
    const kept = clean(JSON.parse(window.sessionStorage.getItem(KEY) ?? "null"));
    window.sessionStorage.removeItem(KEY);
    return kept;
  } catch {
    return {};
  }
}
