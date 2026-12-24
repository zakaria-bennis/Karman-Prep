// Three ways to show what a transition does, for the founder to pick from (2026-12-23; the arrow is out).
// The words of the explanation are the same in all three. The two he passes over are deleted.
import { LESSONS, type Lesson, type Stop } from "./content";

export const TRANSITION_WAYS = ["1", "2", "3"] as const;
export type TransitionWay = (typeof TRANSITION_WAYS)[number];

type More = Partial<Omit<Stop, "say">>;
const base = LESSONS.transition;

const lesson = (wrong: Record<string, More>, stops: More[], more?: Partial<Lesson>): Lesson => ({
  ...base,
  ...more,
  wrong: Object.fromEntries(
    Object.entries(base.wrong).map(([l, w]) => [l, { ...w, at: { ...w.at, ...wrong[l] } }])
  ),
  stops: base.stops.map((s, i) => ({ ...s, ...stops[i] })),
});

const PAST = "cannot be repaired";
const PLAYED = "still works";

/** A sentence that each transition would suit, to hold against the one in the passage. */
const suits = (word: string, says: string) => ({
  beside: { head: `“${word}” would suit a sentence like this`, says: `${word}, ${says}` },
});

export const TRANSITIONS: Record<TransitionWay, Lesson> = {
  // 1. the labels of the grammar sample: what each sentence says, and what the transition says
  "1": lesson(
    {
      A: { labels: { past: PAST, blank: "effect" }, lit: ["past", "played"] },
      C: { labels: { past: PAST, played: PLAYED, blank: "similar idea" } },
      D: { labels: { same: "one cello", blank: "compares two subjects" } },
    },
    [
      { labels: { past: PAST } },
      { labels: { past: PAST, played: PLAYED }, lit: ["past", "played"] },
      { labels: { past: PAST, played: PLAYED, blank: "despite that" } },
    ]
  ),
  // 2. a sentence the transition would really suit, under the one in the passage
  "2": lesson(
    {
      A: suits("As a result", "she bought a different cello."),
      C: suits("Likewise", "a third repair shop refused to fix the cello."),
      D: suits("By contrast", "her second cello has never needed a repair."),
    },
    [
      { beside: { head: "A reader would expect", says: "She stopped playing the cello." } },
      { beside: { head: "A reader would expect", says: "She stopped playing the cello." } },
      suits("Even so", "the cello has never failed on stage."),
    ]
  ),
  // 3. what each choice is for, on the choice itself
  "3": lesson({}, [{}, {}, {}], {
    jobs: { A: "effect", B: "unexpected outcome", C: "similar idea", D: "comparison" },
  }),
};
