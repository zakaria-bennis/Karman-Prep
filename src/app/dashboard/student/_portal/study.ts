// Which study page is open from a section's More practice: the flashcards or Word Line. Shared by the
// button that opens one and the portal that shows it (Shell.tsx). Kept in memory only. Endless mode and
// time trials are not here: they start from a placard over the quiz (play/Placard.tsx).
// An open one is a step of its own in the browser's history, at the same address: the step holds which it is
// (kpStudy), so Back closes it first and forward opens it again.
import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Trail } from "./MistakeLog";

export type Study = {
  mode: "flashcards" | "wordline";
  /** The section it was opened from, for the way back. */
  from: string;
};

let now: Study | null = null;
const heard = new Set<() => void>();
const tell = () => heard.forEach((t) => t());

const kept = () => (window.history.state as { kpStudy?: Study } | null)?.kpStudy ?? null;

export const openStudy = (mode: Study["mode"], from: string) => {
  // a double tap opened it twice, and Back then had to be pressed twice (found 2027-01-01)
  if (now?.mode === mode && kept()?.mode === mode) return;
  now = { mode, from };
  window.history.pushState({ kpStudy: now }, "", window.location.href);
  tell();
  window.scrollTo({ top: 0 });
};
/** The page's own way back: the same step as the browser's Back. */
export const closeStudy = () => {
  if (kept()) return window.history.back();
  now = null;
  tell();
};
/** What the step the browser stands at says is open. */
export const followStudy = () => {
  now = kept();
  tell();
};
const useStudy = () =>
  useSyncExternalStore(
    (t) => {
      heard.add(t);
      return () => heard.delete(t);
    },
    () => now,
    () => null
  );

const NAME = { flashcards: "Flashcards", wordline: "Word Line" } as const;

/** The portal's heading follows it: "Flashcards", with the way back to where it was opened. */
export function useStudyTrail(onTrail: (trail: Trail | null) => void) {
  const study = useStudy();
  const was = useRef(false);
  useEffect(() => {
    window.addEventListener("popstate", followStudy);
    return () => window.removeEventListener("popstate", followStudy);
  }, []);
  useEffect(() => {
    if (study) onTrail({ name: NAME[study.mode], back: study.from, go: closeStudy });
    else if (was.current) onTrail(null);
    was.current = study !== null;
  }, [study, onTrail]);
  return study;
}
