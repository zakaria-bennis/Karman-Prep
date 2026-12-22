// Which study page is open from a section's More practice: the flashcards or Word Line. Shared by the
// button that opens one and the portal that shows it (Shell.tsx). Kept in memory only. Endless mode and
// time trials are not here: they start from a placard over the quiz (play/Placard.tsx).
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

export const openStudy = (mode: Study["mode"], from: string) => {
  now = { mode, from };
  tell();
  window.scrollTo({ top: 0 });
};
export const closeStudy = () => {
  now = null;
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
    if (study) onTrail({ name: NAME[study.mode], back: study.from, go: closeStudy });
    else if (was.current) onTrail(null);
    was.current = study !== null;
  }, [study, onTrail]);
  return study;
}
