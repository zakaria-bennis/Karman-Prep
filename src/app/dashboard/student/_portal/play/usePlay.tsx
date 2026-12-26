"use client";
// A start page's player (split out of PlayLayer.tsx for speed, 2026-11-23). The quiz screen, the
// calculator and the endings are large; the portal now opens without them and fetches them in the
// background (preloadPlay, called once the portal is on screen), so Start does not wait for them.
// Start calls the activity's start action itself, at once (openActivity.ts), so the questions are on
// their way even while the layer's code is still loading (sub-second starts, 2026-12-04).
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { speedStart } from "@/lib/analytics/speed";
import type { PlayScope, TrialScope } from "@/lib/play/types";
import { skill72 } from "@/lib/skills/ids72";
import { useLessonPlayer } from "../lesson/useLessonPlayer";
import type { EndActions } from "./end-view";
import type { LocalQuestion } from "./LocalPlay";
import { openActivity, type Opening } from "./openActivity";
import type { Kept } from "./resume";
import type { Begun } from "@/lib/portal/begun";
import { useClerkWho, waitsForClerk } from "./useClerkWho";
import { forgetWarm } from "./warm";

const load = () => import("./PlayLayer");
const LazyPlayLayer = dynamic(() => load().then((m) => m.PlayLayer), { ssr: false });

/** Fetches the player's code ahead of the first Start. Safe to call more than once. */
export function preloadPlay() {
  load().catch(() => {
    // fetched again on the first Start
  });
}

/** The one layer open on the page, whichever player opened it: the portal's reopen after a reload
 *  (ResumePlay) and a page's own Start are two players, and a tap on the page while a reopened quiz
 *  is still loading would otherwise open a second one sharing the tab's one kept activity. */
let holder: object | null = null;

export type PlayRequest =
  /** `aim`: the study plan starts it easier or harder than the skill's level would. */
  | { kind: "set"; skillId: string; skill: string; aim?: "easier" | "harder" }
  | { kind: "daily" }
  | { kind: "endless"; scope: PlayScope }
  /** Mistakes to review, those of one finished full-length exam (`exam`, the stored exam), or (`setId`) a
   *  curated review set the tutor sent. */
  | { kind: "review"; skillId?: string; questionIds?: string[]; exam?: number; setId?: string }
  | { kind: "trial"; scope: TrialScope }
  | { kind: "challenge"; noWorld?: boolean }
  | { kind: "strategy"; skillId: string; skill: string; questions: LocalQuestion[] }
  /** A new question like one that was missed (src/lib/remix), from the Mistake Log. */
  | { kind: "remix"; remixId: string }
  /** The design page (no student signed in): made-up questions, a made-up ending. */
  | { kind: "demo"; title: string; questions: LocalQuestion[]; placard?: DemoPlacard };

/** The design page's placard, with made-up numbers. */
export type DemoPlacard = { kind: "trial" | "endless" | "daily"; name: string };

/** A start page's player: `play(request, startButton)` opens an activity over the portal. */
export function usePlay(
  actions?: Omit<EndActions, "done">,
  /** Called when the layer closes; `finished` when the activity reached its ending, else `at` is how far
   *  into it they were. */
  onClosed?: (finished: boolean, at?: Begun) => void
) {
  const [now, setNow] = useState<{
    request: PlayRequest;
    from: DOMRect | null;
    starting?: Opening;
    resume?: Kept;
  } | null>(null);
  // the Daily 10's read is kept under the signed-in id: it starts here only once Clerk knows who
  // that is (or the wait is over); otherwise the layer opens it when it does
  const clerk = useClerkWho();
  // a second tap while an activity is already open, here or from another player, is ignored: it
  // would start a run nobody plays
  const [me] = useState(() => ({}));
  const take = useCallback(() => {
    if (holder) return false;
    holder = me;
    return true;
  }, [me]);
  const release = useCallback(() => {
    if (holder === me) holder = null;
  }, [me]);
  // a page that leaves with its layer open lets the others play again
  useEffect(() => release, [release]);
  const play = useCallback(
    (request: PlayRequest, from?: Element | null) => {
      if (!take()) return;
      let starting: Opening | undefined;
      if (clerk.ready || !waitsForClerk(request.kind)) {
        speedStart("quiz_start");
        speedStart("quiz_fetch");
        starting = openActivity(request, clerk.who);
        // the layer reports a failure; an unhandled rejection here would only be noise
        starting.catch(() => undefined);
      }
      setNow({ request, from: from?.getBoundingClientRect() ?? null, starting });
    },
    [clerk.ready, clerk.who, take]
  );
  /** Reopens the activity this tab had open before a reload (resume.ts), straight onto its question. */
  /** Whether it opened: another layer already on the page holds the screen. */
  const reopen = useCallback(
    (kept: Kept) => {
      if (!take()) return false;
      setNow({ request: kept.request, from: null, resume: kept });
      return true;
    },
    [take]
  );
  const shut = (finished: boolean, at?: Begun) => {
    release();
    // what was made ready was for the student as they were before this
    if (finished) forgetWarm();
    setNow(null);
    onClosed?.(finished, at);
  };
  // a tough set's next step is its skill's lesson, opened over the page the set was started from
  const lesson = useLessonPlayer();
  const skillId = now && "skillId" in now.request ? now.request.skillId : undefined;
  const toLesson =
    skillId && skill72(skillId)
      ? () => {
          shut(true);
          void lesson.open(skillId);
        }
      : undefined;
  // on the page's body, so no moving or clipped parent (a sliding skill page) holds it in
  const quiz = now
    ? createPortal(
        <LazyPlayLayer
          key={JSON.stringify(now.request)}
          request={now.request}
          from={now.from}
          starting={now.starting}
          resume={now.resume}
          actions={{ lesson: toLesson, ...actions }}
          onClose={shut}
        />,
        document.body
      )
    : null;
  const layer = (
    <>
      {quiz}
      {lesson.layer}
    </>
  );
  return {
    layer,
    play,
    reopen,
    playing: now?.request ?? null,
    close: () => {
      release();
      setNow(null);
    },
  };
}
