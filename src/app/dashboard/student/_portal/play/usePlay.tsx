"use client";
// A start page's player (split out of PlayLayer.tsx for speed, 2026-11-23). The quiz screen, the
// calculator and the endings are large; the portal now opens without them and fetches them in the
// background (preloadPlay, called once the portal is on screen), so Start does not wait for them.
// Start calls the activity's start action itself, at once (openActivity.ts), so the questions are on
// their way even while the layer's code is still loading (sub-second starts, 2026-12-04).
import { dropSecondTap } from "../secondTap";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { speedStart } from "@/lib/analytics/speed";
import type { PlayScope, TrialScope } from "@/lib/play/types";
import { skill72 } from "@/lib/skills/ids72";
import { useLessonPlayer } from "../lesson/useLessonPlayer";
import { say } from "../say";
import { Say } from "../settingsControls";
import type { EndActions } from "./end-view";
import type { LocalQuestion } from "./LocalPlay";
import { openActivity, type Opening } from "./openActivity";
import { leaveScreen, takeScreen } from "./quizUp";
import type { Kept } from "./resume";
import type { Begun } from "@/lib/portal/begun";
import { useClerkWho, waitsForClerk } from "./useClerkWho";
import { PlayWait, PlayWaitBack } from "../LazyWait";
import { forgetDailyMix } from "./dailyMix";
import { forgetWarm } from "./warm";
import { useFreshPage } from "../useFreshPage";

const load = () => import("./PlayLayer");
type Layer = typeof import("./PlayLayer").PlayLayer;
/** The player, once its code is here: opened by itself then, with no wait at all (a lazy one is held back 0.3 s by
 *  React even when its code has long arrived). */
let ready: Layer | null = null;
const LazyPlayLayer = dynamic(() => load().then((m) => m.PlayLayer), {
  ssr: false,
  loading: PlayWait,
});

/** Fetches the player's code ahead of the first Start. Safe to call more than once. */
export function preloadPlay(): Promise<unknown> {
  return load().then(
    (m) => (ready = m.PlayLayer),
    () => {
      // fetched again on the first Start
    }
  );
}

export type PlayRequest =
  /** `aim`: the study plan starts it easier or harder than the skill's level would. */
  | { kind: "set"; skillId: string; skill: string; aim?: "easier" | "harder" }
  /** A Domain quiz a teacher or tutor set: about 12 questions across the Domain's skills. */
  | { kind: "domain"; domainId: string; name: string }
  | { kind: "daily" }
  | { kind: "endless"; scope: PlayScope }
  /** Mistakes to review, those of one finished full-length exam (`exam`, the stored exam), (`setId`) a
   *  curated review set the tutor sent, (`homeworkId`) a mistake set the tutor gave
   *  as homework, or (`classWork`) the work a teacher gave the whole class. */
  | {
      kind: "review";
      skillId?: string;
      questionIds?: string[];
      exam?: number;
      setId?: string;
      homeworkId?: string;
      classWork?: string;
    }
  | { kind: "trial"; scope: TrialScope }
  | { kind: "challenge"; noWorld?: boolean }
  | { kind: "strategy"; skillId: string; skill: string; questions: LocalQuestion[] }
  /** A new question like one that was missed (src/lib/remix), from the Mistake Log. */
  | { kind: "remix"; remixId: string }
  /** The design page (no student signed in): made-up questions, a made-up ending. */
  | { kind: "demo"; title: string; questions: LocalQuestion[]; placard?: DemoPlacard };

/** What the server keeps when it is left part way (a time trial too, but it says so itself). */
const KEPT: ReadonlySet<PlayRequest["kind"]> = new Set([
  "set",
  "domain",
  "daily",
  "endless",
  "review",
]);

/** The design page's placard, with made-up numbers. */
export type DemoPlacard = { kind: "trial" | "endless" | "daily"; name: string };

/** A start page's player: `play(request, startButton)` opens an activity over the portal. */
export function usePlay(
  actions?: Omit<EndActions, "done">,
  /** Called when the layer closes; `finished` when the activity reached its ending, else `at` is how far
   *  into it they were. `blank`: a time trial with too little answered to check anything off. */
  onClosed?: (finished: boolean, at?: Begun, blank?: boolean) => void
) {
  const [now, setNow] = useState<{
    request: PlayRequest;
    from: DOMRect | null;
    starting?: Opening;
    resume?: Kept;
    /** Which of the two opened it, the same till it closes. */
    Layer: Layer | typeof LazyPlayLayer;
  } | null>(null);
  // the Daily 10's read is kept under the signed-in id: it starts here only once Clerk knows who
  // that is (or the wait is over); otherwise the layer opens it when it does
  const clerk = useClerkWho();
  // a second tap while an activity is already open, here or from another player, is ignored: it
  // would start a run nobody plays
  const [me] = useState(() => ({ open: false }));
  const take = useCallback(() => {
    const took = takeScreen(me);
    if (took) me.open = true;
    return took;
  }, [me]);
  const release = useCallback(() => {
    me.open = false;
    leaveScreen(me);
  }, [me]);
  // a page that leaves with its layer open lets the others play again
  // (React may take an effect down and put it back with the layer still open: it holds the screen again)
  useEffect(() => {
    if (me.open) takeScreen(me);
    return () => leaveScreen(me);
  }, [me]);
  // the button it was opened from gets the keyboard back when it closes, whatever its start card did
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const to = opener.current;
    if (now || !to) return;
    opener.current = null;
    if (to.isConnected && document.activeElement === document.body)
      to.focus({ preventScroll: true });
  }, [now]);
  const play = useCallback(
    (request: PlayRequest, from?: Element | null) => {
      if (!take()) return;
      // Safari does not focus a pressed button, so there it is the one handed in
      const had = document.activeElement;
      const by = had && had !== document.body ? had : from;
      opener.current = by instanceof HTMLElement ? by : null;
      let starting: Opening | undefined;
      if (clerk.ready || !waitsForClerk(request.kind)) {
        speedStart("quiz_start");
        speedStart("quiz_fetch");
        starting = openActivity(request, clerk.who);
        // the layer reports a failure; an unhandled rejection here would only be noise
        starting.catch(() => undefined);
      }
      setNow({
        request,
        from: from?.getBoundingClientRect() ?? null,
        starting,
        Layer: ready ?? LazyPlayLayer,
      });
    },
    [clerk.ready, clerk.who, take]
  );
  /** Reopens the activity this tab had open before a reload (resume.ts), straight onto its question. */
  /** Whether it opened: another layer already on the page holds the screen. */
  const reopen = useCallback(
    (kept: Kept) => {
      if (!take()) return false;
      setNow({ request: kept.request, from: null, resume: kept, Layer: ready ?? LazyPlayLayer });
      return true;
    },
    [take]
  );
  const kind = now?.request.kind ?? "demo";
  const shut = (finished: boolean, at?: Begun, blank?: boolean) => {
    release();
    // what was made ready was for the student as they were before this: also when it is left part way, since one
    // brought back after a refresh was read by the page under it, and Start then opened it an answer short
    if (finished || at?.answered) {
      forgetWarm();
      forgetDailyMix();
    }
    setNow(null);
    // left part way: what they answered is kept, and Start takes it up again. A time trial has said so
    // already, in the question it asks before it lets them go.
    if (!finished && at?.answered && KEPT.has(kind)) say("Your progress is saved.");
    dropSecondTap();
    onClosed?.(finished, at, blank);
  };
  // a tough set's next step is its skill's lesson, opened over the page the set was started from
  const lesson = useLessonPlayer();
  const freshPage = useFreshPage();
  const skillId = now && "skillId" in now.request ? now.request.skillId : undefined;
  const toLesson =
    skillId && skill72(skillId)
      ? () => {
          shut(true);
          // the page under the lesson shows what the set changed
          freshPage();
          void lesson.open(skillId);
        }
      : undefined;
  // on the page's body, so no moving or clipped parent (a sliding skill page) holds it in
  const quiz = now
    ? createPortal(
        <PlayWaitBack.Provider value={() => shut(false)}>
          <now.Layer
            key={JSON.stringify(now.request)}
            request={now.request}
            from={now.from}
            starting={now.starting}
            resume={now.resume}
            actions={{ lesson: toLesson, ...actions }}
            onClose={shut}
          />
        </PlayWaitBack.Provider>,
        document.body
      )
    : null;
  const layer = (
    <>
      {quiz}
      {lesson.layer}
      {lesson.failed && (
        <Say tone="problem">The lesson didn&rsquo;t load. Try again in a moment.</Say>
      )}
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
