"use client";
// Every activity, played for real from its start page to its ending (overnight build, 2026-11-22).
// A start page (the skill page, the Daily 10's, endless's, a time trial's, the challenge card, a
// lesson's compass) calls `play(request, from)`; this layer covers the portal and:
//   placard  a time trial, endless and the Daily 10 open under their placard (Placard.tsx), over the quiz,
//            blurred, while the questions load behind it: its Start is the start (founder, 2026-12-22)
//   opens    anything else: the Start button's glass grows into the whole screen while the questions are fetched
//            (something new, not a mirror of the ending's transition: founder, 2026-11-20)
//   plays    the activity on the real quiz screen (RunPlay, ChallengePlay, LocalPlay)
//   ends     the last question is carried into the ending (ActivityEnd), which banks nothing itself:
//            the server banked the coins when the run finished
// Done closes it and asks the portal to read the student again, so levels and coins are current.
// With less motion asked for, nothing animates.
import gsap from "gsap";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { portalFontVars } from "@/components/portal/fonts";
import { speedEnd, speedStart } from "@/lib/analytics/speed";
import { SLOW_WAIT_MS, failedToReach, isOnline, useBrowserOnline } from "@/lib/connection/online";
import { prefersStill } from "@/lib/painting/motion";
import { actionBeginTrial } from "@/app/learn/play-actions";
import { actionResumeRun } from "@/app/learn/quiz-run-actions";
import type { RunView } from "@/lib/assembler/run-types";
import { HARDEST_MESSAGE, isFewQuestions } from "@/lib/assembler/plan-limit";
import type { Begun } from "@/lib/portal/begun";
import { offersPro } from "@/lib/portal/locks";
import { skill72 } from "@/lib/skills/ids72";
import { isFinishing, untilFinished } from "@/lib/quiz/until-finished";
import { readPlay } from "./readPlay";
import { workOn } from "@/lib/skills/work-on";
import { keepsStreak } from "@/lib/student/streak";
import { useNoteDone } from "../justDone";
import { knowOf } from "../knowOf";
import { useNextTask } from "../nextTask";
import { usePortalData } from "../portalData";
import { usePlayViewer } from "./playViewer";
import { PRO_WORDS, TRIAL_WORDS } from "../trial/words";
import { askUpgrade } from "../upgradeStore";
import { ActivityEnd } from "./ActivityEnd";
import { ChallengeLook, ChallengePlay } from "./ChallengePlay";
import { useClerkWho, waitsForClerk } from "./useClerkWho";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { endActions } from "./end-actions";
import { endFromRun } from "./end-from-run";
import { localEnd } from "./local-end";
import { holdFocus } from "./hold-focus";
import type { EndActions, EndView } from "./end-view";
import { NOT_SENT } from "@/components/learn/quiz-shell/QuizAlert";
import { RemixPlay } from "@/components/learn/remix/RemixPlay";
import { LocalPlay } from "./LocalPlay";
import { openActivity, reopenActivity, reopenRun } from "./openActivity";
import type { Opened, Opening } from "./openActivity";
import { forget, putBack, remember, type Kept, type Reopen } from "./resume";
import { bankStrategy } from "./strategy-coins";
import { placardOf, PlacardOver } from "./Placard";
import { RunPlay } from "./RunPlay";
import { SET_SIZE } from "@/lib/play/mastery";
import type { PlayRequest } from "./usePlay";
import styles from "./play.module.css";

/** A request that never reached the server: the sentence depends on whether there is a connection. */
function unreached(): Phase {
  return { at: "error", text: failedToReach(), net: !isOnline() };
}

type Phase =
  | { at: "opening" }
  // `net`: the connection was gone when it failed, so it opens again by itself once it is back
  // `again`: what Try again does, when it is not opening the activity again
  | {
      at: "error";
      text: string;
      limit?: boolean;
      done?: boolean;
      net?: boolean;
      again?: () => void;
    }
  | { at: "playing"; opened: Opened }
  | { at: "ending"; opened: Opened; end: EndView }
  | { at: "ended"; end: EndView };

/** Asks for a run again (its finish still being saved); null when the ask fails. */
const askRun = (runId: string) => async (): Promise<RunView | null> => {
  const r = await actionResumeRun({ runId });
  return r.ok ? r.value : null;
};

/** A time trial whose clock is running already. Anything else half done waits for its placard's Start, so
 *  the placard never leaves by itself as the student reaches for it. */
const underway = (view: RunView) => !!view.trial && !view.trial.waiting;
const waitingTrial = (o: Opened) => o.kind === "run" && !!o.view.trial?.waiting;

/** Tells the server the round has begun, asked twice. Should neither get through, the round still counts:
 *  its time comes with its answers. */
async function beginOnServer(runId: string) {
  for (let tries = 0; tries < 2; tries++) {
    const r = await actionBeginTrial({ runId }).catch(() => null);
    if (r?.ok) return;
  }
}

/** How the activity on screen would reopen after a reload (resume.ts); null when it is not kept. */
function reopenOf(request: PlayRequest, opened: Opened): Reopen | null {
  if (opened.kind === "run") return { kind: "run", runId: opened.view.id, seed: opened.seed };
  if (opened.kind === "challenge") return { kind: "challenge" };
  return request.kind === "strategy" && opened.kind === "local" && opened.key
    ? { kind: "local", key: opened.key }
    : null;
}

export function PlayLayer({
  request: asked,
  from: startedFrom,
  starting,
  resume,
  actions,
  onClose,
}: {
  request: PlayRequest;
  /** The start action, already called when Start was pressed (usePlay), so the questions were on
   *  their way while this layer's code loaded. Used for the first opening only. */
  starting?: Opening;
  /** Where the Start button was, for the glass to grow from. */
  from?: DOMRect | null;
  /** The activity this tab had open before a reload (resume.ts): it reopens straight onto its
   *  question, with no start page and nothing growing in. */
  resume?: Kept;
  /** What the ending's buttons do, beyond Done (which closes this). */
  actions?: Omit<EndActions, "done">;
  /** `finished`: the activity asked for reached its ending before it was closed. Left before that, `at` is
   *  how far into it they were. */
  onClose(finished: boolean, at?: Begun): void;
}) {
  const router = useRouter();
  const portal = usePortalData();
  // whose Daily 10 read Start may take (play/dailyMix.ts); read when the activity opens
  const who = useRef<string | null | undefined>(null);
  const clerk = useClerkWho();
  who.current = clerk.who;
  // the activity now: the one asked for, then perhaps a review of its mistakes or another set
  const [request, setRequest] = useState<PlayRequest>(asked);
  const wallet = portal?.rewards?.coins ?? 0;
  const root = useRef<HTMLDivElement>(null);
  const quiz = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>({ at: "opening" });
  const [attempt, setAttempt] = useState(0);
  const from = startedFrom ?? null;
  // its placard's Start was pressed; the questions may still be on their way
  const [begun, setBegun] = useState(false);
  const placard = resume && request === asked && !attempt ? null : placardOf(request);
  const under = !!placard && !begun;
  const [card, setCard] = useState<HTMLElement | null>(null);
  const worked = useRef<Record<string, number>>({});
  // a run's finish still being saved: the quiz stays, under a spinner, until it is
  const [waiting, setWaiting] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  /** The finished run's misses, for "Review mistakes". */
  const [missed, setMissed] = useState<string[]>([]);
  // the challenge, as graded, for its ending's look-only Review; open while `looking`
  const [graded, setGraded] = useState<{
    questions: StudentQuizQuestion[];
    reviews: Record<string, StudentQuizReview>;
    seed: string;
    day: string;
  } | null>(null);
  const [looking, setLooking] = useState(false);
  // what is next on the student's day: the page that started this knows best, else the account says
  const fromAccount = useNextTask(request);
  const step = actions?.next === undefined ? fromAccount : actions.next;
  // reopening after a reload, until the activity is on screen again
  const reopening = useRef(resume ?? null);
  // put back for the next load (it could not be reached): leaving must not let it go
  const keepOnLeave = useRef(false);
  // the time trial or review on screen when it failed: Try again goes back to it, never to a new one
  const failed = useRef<Extract<Opened, { kind: "run" }> | null>(null);
  // the first question of a reopened activity is simply there: nothing settles in
  const still = useRef(!!resume);

  // the portal's menu steps away while a quiz has the screen
  useEffect(() => {
    const doc = document.documentElement;
    doc.setAttribute("data-quiz-up", "");
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const release = holdFocus(root.current);
    return () => {
      doc.removeAttribute("data-quiz-up");
      document.body.style.overflow = overflow;
      release();
    };
  }, []);

  // open the activity (again after Try again)
  // the Daily 10 opens once Clerk has loaded (its read is kept under the signed-in id) or the wait
  // is over; every other activity opens at once
  // a read handed in by the start page (usePlay) was already made under the right id: no second wait
  const handedIn = attempt === 0 && request === asked && !!starting;
  // a reopened run is asked for by its id: nothing waits on Clerk (that one only: a Daily 10 the
  // ending's buttons open later waits as usual)
  const reopened = request === asked && !!resume;
  const loaded = clerk.ready || !waitsForClerk(request.kind) || handedIn || reopened;
  useEffect(() => {
    if (!loaded) return;
    let live = true;
    setPhase({ at: "opening" });
    const early = attempt === 0 && request === asked ? starting : undefined;
    if (!early) {
      speedStart("quiz_start");
      speedStart("quiz_fetch");
    }
    const kept = reopening.current;
    // reopened after a reload but out of reach even asked twice: back to the portal, kept for the
    // next load (never a blank screen, never an error over a quiz the student did not ask for)
    const later = () => {
      if (kept) putBack(kept);
      keepOnLeave.current = true;
      onClose(false);
    };
    (kept
      ? reopenActivity(kept)
      : failed.current
        ? reopenRun(failed.current, request)
        : (early ?? openActivity(request, who.current))
    )
      .then((r) => {
        if (!live) return;
        speedEnd("quiz_fetch");
        // reopened after a reload but no longer theirs: the student is not in it
        if ("error" in r && r.gone) {
          forget();
          return onClose(false);
        }
        if ("error" in r && r.keep) return later();
        reopening.current = null;
        if ("error" in r)
          return setPhase({ at: "error", text: r.error, limit: r.limit, done: r.done });
        failed.current = null;
        // a run that was already finished (today's Daily 10 done) goes straight to its ending
        if (r.kind === "run" && r.view.completedAt)
          return setPhase({ at: "ended", end: endFromRun(r.view, { wallet }) });
        // reopened while its finish is still being saved: the wait stays up until it is finished
        if (r.kind === "run" && isFinishing(r.view)) {
          void untilFinished(askRun(r.view.id), () => live).then((done) => {
            if (!live) return;
            setPhase(done ? { at: "ended", end: endFromRun(done, { wallet }) } : unreached());
          });
          return;
        }
        // a clock already running waits for no press
        if (!placard || (r.kind === "run" && underway(r.view))) setBegun(true);
        setPhase({ at: "playing", opened: r });
        // a skill set's second chances, once its first question is on screen (a GET, so the first
        // answer never waits behind it: actions run one at a time)
        if (r.kind === "run" && request.kind === "set" && r.view.total >= SET_SIZE)
          readPlay("second-chances")
            .then((chances) => {
              if (!live || !chances.ok) return;
              setPhase((now) =>
                now.at === "playing" && now.opened === r
                  ? { ...now, opened: { ...r, chances: chances.value } }
                  : now
              );
            })
            .catch(() => undefined);
      })
      .catch(() => {
        if (!live) return;
        if (kept) return later();
        setPhase(unreached());
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, attempt, loaded]);

  // the Start button's glass grows into the screen
  const opening = phase.at === "opening";
  useLayoutEffect(() => {
    const el = root.current?.querySelector<HTMLElement>("[data-grow]");
    if (!opening || !el || prefersStill() || !from) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const tl = gsap.timeline();
    tl.fromTo(
      el,
      {
        clipPath: `inset(${from.top}px ${w - from.right}px ${h - from.bottom}px ${from.left}px round 18px)`,
        opacity: 0.6,
      },
      {
        clipPath: "inset(0px 0px 0px 0px round 0px)",
        opacity: 1,
        duration: 0.7,
        ease: "power3.inOut",
      }
    );
    return () => void tl.kill();
  }, [from, opening]);

  // a time trial's clock starts with its placard's Start: here at once, and on the server beside it
  useLayoutEffect(() => {
    if (!begun || phase.at !== "playing" || phase.opened.kind !== "run") return;
    const { opened } = phase;
    if (!waitingTrial(opened)) return;
    const { waiting: _, ...trial } = opened.view.trial!;
    const startedAt = new Date(Date.now() + opened.offset).toISOString();
    setPhase({ at: "playing", opened: { ...opened, view: { ...opened.view, trial, startedAt } } });
    void beginOnServer(opened.view.id);
  }, [begun, phase]);

  // the first question settles into place when it arrives: readable from its first frame (it rose
  // from nothing over 0.55 s, so a question that had arrived still could not be read; sub-second
  // starts, 2026-12-04)
  const playing = phase.at === "playing" && !under;
  useLayoutEffect(() => {
    if (!playing) return;
    // the placard took its Start button, and the focus with it: the keyboard goes on in the quiz
    if (!quiz.current?.contains(document.activeElement))
      root.current?.focus({ preventScroll: true });
    if (still.current) return void (still.current = false);
    if (prefersStill() || !quiz.current) return;
    const tween = gsap.fromTo(
      quiz.current,
      { opacity: 0.85, y: 10 },
      { opacity: 1, y: 0, duration: 0.25, ease: "power2.out" }
    );
    return () => void tween.kill();
  }, [playing]);

  // the activity on screen is kept for this tab, so a reload (Safari killing the page, a pull to
  // refresh) brings the student back to it; it is let go at its ending, on closing, or on leaving
  const keptFor = playing ? phase.opened : null;
  const viewer = usePlayViewer();
  useEffect(() => {
    if (!keptFor || !viewer) return;
    const reopen = reopenOf(request, keptFor);
    if (reopen) remember(viewer, request, reopen);
  }, [keptFor, viewer, request]);
  const over = phase.at === "ending" || phase.at === "ended";
  useEffect(() => {
    if (over) forget();
  }, [over]);
  useEffect(
    () => () => {
      if (!keepOnLeave.current) forget();
    },
    []
  );

  const finish = (opened: Opened, end: EndView) => {
    setCard(quiz.current?.querySelector<HTMLElement>("[data-quiz-shell]") ?? null);
    // the first task finished today keeps the streak: its ending says so, whatever it was
    const keeps =
      !end.streak && portal?.today.kept === false && keepsStreak(end.activity, end.total);
    setPhase({
      at: "ending",
      opened,
      end: keeps ? { ...end, streak: { days: portal.streak + 1 } } : end,
    });
  };

  /** A lesson's strategy quiz is over: its coins, then its ending. Out of reach, Try again asks for them
   *  again with the same answers; refused, the ending comes without them. */
  const banking = useRef(false);
  const finishStrategy = async (
    opened: Opened,
    end: EndView,
    asked: Parameters<typeof bankStrategy>[0]
  ) => {
    if (banking.current) return;
    banking.current = true;
    setWaiting(true);
    const paid = await bankStrategy(asked);
    banking.current = false;
    if (!alive.current) return;
    setWaiting(false);
    if (paid)
      return finish(
        opened,
        paid === "refused"
          ? end
          : {
              ...end,
              coins: paid.coins,
              coinLines: paid.lines,
              wallet: paid.walletBefore,
              multiplier: paid.multiplier,
            }
      );
    const again = () => {
      setPhase({ at: "playing", opened });
      void finishStrategy(opened, end, asked);
    };
    setPhase({ at: "error", text: NOT_SENT, again });
  };

  const end = phase.at === "ending" || phase.at === "ended" ? phase.end : null;
  const finished = !!end;
  // the page under this says at once what the ending said (justDone.tsx)
  const noteRight = useNoteDone(end);
  // how far into the activity asked for they are, and whether it reached its ending: a review of its
  // mistakes left half way does not undo that
  const at = useRef<Begun | undefined>(undefined);
  const reached = useRef(false);
  useEffect(() => {
    if (finished && request === asked) reached.current = true;
  }, [finished, request, asked]);
  const progress = (answered: number, total: number) => {
    if (request === asked) at.current = { answered, total };
  };
  const close = useCallback(() => {
    forget();
    onClose(finished || reached.current, at.current);
    // nothing was played when it closes at its placard, so there is nothing to read again
    if (!under) router.refresh();
  }, [onClose, router, finished, under]);

  const error = (text: string, limit?: boolean) => setPhase({ at: "error", text, limit });
  const askAgain = () => setAttempt((n) => n + 1);
  /** The plan's limit was met: the free trial opens over the page this was started from. */
  const upgrade = (text: string) => {
    close();
    askUpgrade(text === HARDEST_MESSAGE ? "hardest" : isFewQuestions(text) ? "plan" : "questions");
  };

  /** The skill to work on after this one, in its section. */
  const nextSkill = (r: PlayRequest) => {
    const here = r.kind === "set" ? skill72(r.skillId) : undefined;
    if (!here || !portal) return undefined;
    const to = workOn(here.section, { ...knowOf(portal), not: here.id });
    return {
      name: to.name,
      go: () => setRequest({ kind: "set", skillId: to.id, skill: to.name }),
    };
  };

  // a wait that runs long offers the way back, so nobody is left watching a spinner
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!opening) return;
    const timer = window.setTimeout(() => setSlow(true), SLOW_WAIT_MS);
    return () => {
      window.clearTimeout(timer);
      setSlow(false);
    };
  }, [opening, attempt]);

  // it failed with no connection: open it again the moment the connection is back
  const online = useBrowserOnline();
  const offlineFail = phase.at === "error" && !!phase.net;
  useEffect(() => {
    if (online && offlineFail) setAttempt((n) => n + 1);
  }, [online, offlineFail]);
  let body: ReactNode = null;
  // under its placard the quiz is not drawn yet, so its clocks and its record of the first question begin
  // with the student's Start
  const opened =
    (phase.at === "playing" && !under && !waitingTrial(phase.opened)) || phase.at === "ending"
      ? phase.opened
      : null;
  if (opened?.kind === "run") {
    const ended = (view: RunView) => {
      noteRight(view.reviews);
      setMissed(
        Object.values(view.reviews)
          .filter((r) => !r.isCorrect)
          .map((r) => r.questionId)
      );
      finish(opened, endFromRun(view, { wallet, worked: worked.current }));
    };
    body = (
      <RunPlay
        view={opened.view}
        seed={opened.seed}
        clockOffset={opened.offset}
        secondChances={opened.chances}
        onWorked={(id, ms) => (worked.current[id] = ms)}
        onProgress={progress}
        onFinished={ended}
        onFinishing={(view) => {
          // every answer is in and the finish is still being saved: busy, asking until it is
          setWaiting(true);
          void untilFinished(askRun(view.id), () => alive.current).then((done) => {
            if (!alive.current) return;
            setWaiting(false);
            if (done) ended(done);
            else error("We could not reach Karman. Try again.");
          });
        }}
        onExit={close}
        onError={(text, limit) => {
          if (request.kind === "trial" || request.kind === "review") failed.current = opened;
          error(text, limit);
        }}
      />
    );
  } else if (opened?.kind === "challenge")
    body = (
      <ChallengePlay
        today={opened.today}
        noWorld={request.kind === "challenge" && request.noWorld}
        onExit={close}
        onError={error}
        onFinished={({ answers, done, results, reviews }) => {
          // Review on the challenge's ending looks over both questions, right or not, including
          // one answered on an earlier visit today
          noteRight(reviews);
          setGraded({
            questions: opened.today.questions
              .filter((q) => reviews[q.question.id])
              .map((q) => q.question),
            reviews,
            seed: opened.today.seed,
            day: opened.today.day,
          });
          finish(opened, {
            activity: "challenge",
            title: "Challenge",
            right: answers.filter((a) => a.ok).length,
            total: answers.length,
            answers,
            coins: done?.coins.total ?? 0,
            coinLines: done?.coins.lines ?? [],
            wallet: done?.coins.walletBefore ?? wallet,
            multiplier: done?.multiplier.after ?? opened.today.multiplier,
            challenge: done?.multiplier ?? {
              before: opened.today.multiplier,
              after: opened.today.multiplier,
            },
            results,
          });
        }}
      />
    );
  else if (opened?.kind === "remix")
    // one question: its explanation is its ending, and Done goes back to where it was asked for
    body = (
      <RemixPlay
        question={opened.remix.question}
        review={opened.remix.review}
        seed={opened.remix.seed}
        onClose={close}
      />
    );
  else if (opened?.kind === "local")
    body = (
      <LocalPlay
        questions={opened.questions}
        section={request.kind === "strategy" ? "Strategy" : "Skill set"}
        topic={opened.title}
        seed={opened.seed}
        playKey={opened.key}
        onProgress={progress}
        onExit={close}
        onFinished={(right, answers) => {
          const end = localEnd(request, right, wallet);
          if (request.kind === "strategy")
            void finishStrategy(opened, end, {
              skillId: request.skillId,
              answers,
              // a browser too old for it asks without
              ask: crypto.randomUUID?.(),
            });
          else finish(opened, end);
        }}
      />
    );

  return (
    <div
      ref={root}
      className={`${styles.layer} ${portalFontVars}`}
      data-play={request.kind}
      tabIndex={-1}
    >
      {!placard && (phase.at === "opening" || phase.at === "error") && (
        <div className={styles.grow} data-grow aria-hidden="true" />
      )}
      {placard && (
        <PlacardOver
          // another round of it starts under its placard again
          key={attempt}
          placard={placard}
          view={phase.at === "playing" && phase.opened.kind === "run" ? phase.opened.view : null}
          shown={phase.at === "opening" || (phase.at === "playing" && under)}
          behind={phase.at === "opening" || phase.at === "error" || under}
          pressed={begun}
          slow={slow}
          onStart={() => setBegun(true)}
          onAgain={askAgain}
          onClose={close}
        />
      )}
      {!placard && phase.at === "opening" && (
        <div className={styles.wait} role="status">
          <span className={styles.spinner} aria-hidden="true" />
          Getting your questions ready
          {slow && (
            <div className={styles.slow}>
              <p>This is taking longer than usual.</p>
              <div className={styles.row}>
                <button type="button" className={styles.go} onClick={askAgain}>
                  Try again
                </button>
                <button type="button" className={styles.back} onClick={close}>
                  Back
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {phase.at === "error" && !placard && <div className={styles.veil} aria-hidden="true" />}
      {phase.at === "error" && (
        <div className={styles.wait} role="alert">
          <p>{phase.text}</p>
          <div className={styles.row}>
            {phase.done || phase.net ? null : phase.limit ? (
              portal && offersPro(portal.planId) ? (
                <button type="button" className={styles.go} onClick={() => upgrade(phase.text)}>
                  {portal.hadPlan ? PRO_WORDS.barGo : TRIAL_WORDS.go}
                </button>
              ) : (
                <a className={styles.go} href="/billing">
                  Upgrade
                </a>
              )
            ) : (
              <button type="button" className={styles.go} onClick={phase.again ?? askAgain}>
                Try again
              </button>
            )}
            <button type="button" className={phase.done ? styles.go : styles.back} onClick={close}>
              Back
            </button>
          </div>
        </div>
      )}
      {body && phase.at !== "ended" && (
        <div ref={quiz} className={styles.quiz} aria-busy={waiting || undefined}>
          {body}
        </div>
      )}
      {waiting && phase.at === "playing" && (
        <div className={styles.wait} role="status">
          <span className={styles.spinner} aria-hidden="true" />
        </div>
      )}
      {end && (
        <ActivityEnd
          view={end}
          noWorld={request.kind === "challenge" && request.noWorld}
          intro={phase.at === "ending" ? { kind: "singularity", card } : undefined}
          onGone={() => setPhase({ at: "ended", end })}
          paused={looking}
          actions={endActions(request, {
            ...actions,
            next: step && {
              ...step,
              go: () => {
                // this one closes first, so its row is checked off as the next one opens
                close();
                step.go();
              },
            },
            nextSkill: nextSkill(request),
            done: close,
            again: () => {
              setBegun(false);
              setAttempt((n) => n + 1);
            },
            review: () =>
              graded && request.kind === "challenge"
                ? setLooking(true)
                : setRequest(
                    missed.length
                      ? { kind: "review", questionIds: missed }
                      : {
                          kind: "review",
                          skillId: request.kind === "set" ? request.skillId : undefined,
                        }
                  ),
            practice: (skillId, skill) => setRequest({ kind: "set", skillId, skill }),
          })}
        />
      )}
      {looking && graded && (
        <div className={styles.look}>
          <ChallengeLook {...graded} onDone={() => setLooking(false)} />
        </div>
      )}
    </div>
  );
}
