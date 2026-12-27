"use client";
import { createContext, useContext, useState } from "react";
import type { Hint, HintsGiven } from "@/lib/hints/hints";
import type { QuizMode } from "@/lib/quiz/mode";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { useShellMotion } from "../motion";

/** Where the lamp's light went into the card, in the card's own measure. */
export type Touch = { x: number; y: number };
/** How many hints the light has reached. */
export type Lit = Touch & { n: number };
export type Hints = {
  q: StudentQuizQuestion;
  /** The ones the student has opened. */
  open: Hint[];
  lit: Lit;
  /** How many the student has had in sight before. */
  seen: number;
  /** Nothing more to open. */
  spent: boolean;
  still: boolean;
  press(): void;
  reached(touch: Touch): void;
};

type Kept = { wanted: number; lit: Lit; given: HintsGiven | null };
const NO_SPOTS: Hint["spots"] = [];
const NONE: Kept = { wanted: 0, lit: { n: 0, x: 0, y: 0 }, given: null };

/** The hints of the question on screen: in practice, before the answer is in, when it has one. The first is
 *  with the question; the host brings the others with the first press, and counts each press (`onHint`). */
export function useHints(props: {
  q: StudentQuizQuestion | undefined;
  mode: QuizMode;
  review: StudentQuizReview | undefined;
  /** Those opened before a reload. */
  opened?: Readonly<Record<string, HintsGiven>>;
  onHint?(questionId: string, count: number): Promise<HintsGiven | null>;
  onFail(): void;
}): Hints | null {
  const { q, mode, review, opened, onHint, onFail } = props;
  const [kept, setKept] = useState<Record<string, Kept>>({});
  const { reduced: still } = useShellMotion();
  const say = q?.hint?.trim();
  if (!q || !say || !mode.hints || review) return null;
  const id = q.id;
  const before = opened?.[id];
  const start: Kept = before
    ? { wanted: before.taken, lit: { n: before.taken, x: 0, y: 0 }, given: before }
    : NONE;
  const now = kept[id] ?? start;
  const change = (to: (was: Kept) => Partial<Kept>) =>
    setKept((all) => {
      const was = all[id] ?? start;
      return { ...all, [id]: { ...was, ...to(was) } };
    });

  const all = now.given?.hints ?? [{ say, spots: NO_SPOTS }];
  const open = all.slice(0, now.wanted);
  const spent = !!now.given && now.wanted >= all.length;
  return {
    q,
    open,
    lit: still ? { ...now.lit, n: open.length } : now.lit,
    seen: now.lit.n,
    spent,
    still,
    press() {
      if (spent) return;
      const wanted = now.wanted + 1;
      change(() => ({ wanted }));
      const asked = onHint
        ? onHint(id, Math.min(3, wanted))
        : Promise.resolve({ hints: all, taken: 1 });
      void asked.then((given) => {
        if (given)
          return change((was) => ({
            given,
            wanted: Math.min(was.wanted, given.hints.length),
          }));
        // the first is here all the same; one that could not be brought can be asked for again
        change((was) => (was.given ? {} : { wanted: Math.min(was.wanted, 1) }));
        if (wanted > 1 && !now.given) onFail();
      });
    },
    reached: (touch) =>
      change((was) => ({ lit: { ...touch, n: Math.max(was.lit.n, open.length) } })),
  };
}

export const HintsContext = createContext<Hints | null>(null);
export const useOpenHints = () => useContext(HintsContext);
