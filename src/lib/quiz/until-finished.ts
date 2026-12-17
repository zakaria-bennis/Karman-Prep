// A run whose every answer is in but whose finish is still being saved (another request holds it,
// or the save failed and is tried again): the screen shows it is busy and asks again until the run
// comes back finished, never an error or the first module (review of PR 411, 2026-12-06). The
// server takes over a finish left by a request that stopped after 30 s (finish-claim.ts).
import type { RunView } from "@/lib/assembler/run-types";

/** Every answer is in and the run is not finished yet. A timed run with no open section is one too,
 *  however it was opened. */
export function isFinishing(view: RunView): boolean {
  return (
    !view.completedAt && (!!view.finishing || (view.grading === "end" && view.current === null))
  );
}

/** Asks for the run every `gapMs` until it comes back finished. Null when it does not within
 *  `tries` asks (the caller shows its usual error), or when `live` turns false. A failed ask is
 *  asked again. */
export async function untilFinished(
  ask: () => Promise<RunView | null>,
  live: () => boolean = () => true,
  { tries = 40, gapMs = 2000 }: { tries?: number; gapMs?: number } = {}
): Promise<RunView | null> {
  for (let i = 0; i < tries && live(); i++) {
    await new Promise((go) => setTimeout(go, gapMs));
    if (!live()) return null;
    const view = await ask().catch(() => null);
    if (view?.completedAt) return view;
  }
  return null;
}
