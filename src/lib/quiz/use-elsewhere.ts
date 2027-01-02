"use client";
// A timed section of a run (a time trial, a mistake set, the level check) that is open on two devices or in two
// tabs. Handed in on one, the other ran on and took answers that could not count, without a word (blind test,
// 2027-01-01): now it says so. Until then each shows what was answered on the other.
import { useEffect, useRef, useState } from "react";
import { actionResumeRun } from "@/app/learn/quiz-run-actions";
import type { RunView } from "@/lib/assembler/run-types";
import type { KeptAnswers } from "./kept-answers";
import { useComeBack } from "./use-come-back";

/** Karman said that the section is over, and could not be asked what became of it: asked again after this. */
const ASK_AGAIN_MS = 5_000;
/** An answer is refused as soon as the section is being graded, a moment before it is closed. Still open after
 *  this many looks, it was set aside. */
const STILL_OPEN_MS = 1_500;
const STILL_OPEN_LOOKS = 2;
/** With another section to come Karman takes late answers without a word, so it is asked, at most this often and
 *  only once another answer was given here. */
const LOOK_MS = 15_000;

export type Elsewhere = {
  /** The run as it is now; null when it was set aside (the same one was started anew). */
  view: RunView | null;
  /** How many answers of this device do not count. */
  lost: number;
};

export function useElsewhere({
  runId,
  section,
  more = false,
  answers,
  handingIn,
}: {
  runId: string;
  /** Which section of the run is on screen. */
  section: number;
  /** Another section follows this one. */
  more?: boolean;
  answers: KeptAnswers;
  /** This device is handing it in, or its time is up: what follows is its own doing. */
  handingIn: () => boolean;
}) {
  // it is said of this section only: once the student has gone on to the next, that one is still open
  const [said, setSaid] = useState<{ of: string; over: Elsewhere } | null>(null);
  const of = `${runId} ${section}`;
  const over = said?.of === of ? said.over : null;
  const [merged, setMerged] = useState<Record<string, string | null>>();
  const mine = useRef(handingIn);
  useEffect(() => {
    mine.current = handingIn;
  });

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async (lost: number, looks = 0) => {
      if (!live || mine.current()) return;
      const r = await actionResumeRun({ runId }).catch(() => null);
      if (!live || mine.current()) return;
      if (!r || (!r.ok && !r.gone)) {
        timer = setTimeout(() => void ask(lost, looks), ASK_AGAIN_MS);
        return;
      }
      const moved = r.ok && (!!r.value.completedAt || (r.value.current ?? 0) !== section);
      if (r.ok && !moved && looks < STILL_OPEN_LOOKS) {
        timer = setTimeout(() => void ask(lost, looks + 1), STILL_OPEN_MS);
        return;
      }
      setSaid({ of, over: { view: moved && r.ok ? r.value : null, lost } });
    };
    answers.whenOver((lost) => void ask(lost));
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [answers, runId, section, of]);

  const look = useComeBack(async () => {
    if (mine.current() || over) return;
    const r = await actionResumeRun({ runId });
    if (!r.ok || mine.current()) return;
    // handed in over there: what this device still has to send is refused, and counted
    if (r.value.completedAt || (r.value.current ?? 0) !== section)
      return setSaid({ of, over: { view: r.value, lost: answers.unsent() } });
    setMerged(answers.take(r.value.picked ?? {}));
  });
  useEffect(() => {
    if (!more) return;
    const all = () => JSON.stringify(answers.given());
    let seen = all();
    const timer = setInterval(() => {
      if (document.hidden || all() === seen) return;
      seen = all();
      look();
    }, LOOK_MS);
    return () => clearInterval(timer);
  }, [more, answers, look]);
  return { over, merged, look };
}
