"use client";
// Drives the shared quiz screen (QuizShell) for every quiz flow: the Daily 10, practice sets and
// Domain quizzes grade each answer; the diagnostic grades each timed section.
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { LeaveDialog } from "@/components/learn/quiz-shell/LeaveDialog";
import { ANSWERED_ELSEWHERE, NOT_SENT, QuizAlert } from "@/components/learn/quiz-shell/QuizAlert";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { modeFor } from "@/lib/quiz/mode";
import { isClose } from "@/lib/quiz-session";
import { handIn, sendAnswer, type HandedIn } from "@/lib/quiz/hand-in";
import { missedWords } from "@/lib/quiz/late-words";
import { useElsewhere } from "@/lib/quiz/use-elsewhere";
import { useHeldAnswer } from "@/lib/quiz/use-held-answer";
import { usePickedKept } from "@/lib/quiz/use-picked-kept";
import { keepAnswers, type KeptAnswers } from "@/lib/quiz/kept-answers";
import { isFinishing, untilFinished } from "@/lib/quiz/until-finished";
import { useQuestionTime } from "@/lib/quiz/use-question-time";
import { useSectionClock } from "@/lib/quiz/section-clock";
import { clearWorkspaces, sectionBegun, sectionStart } from "@/lib/quiz/workspace";
import {
  actionFlagForTutor,
  actionRemoveTutorFlag,
  actionQuizStudentState,
  actionReportProblem,
  actionSetBookmark,
} from "@/app/learn/saved-question-actions";
import {
  actionNoteAnswerSignals,
  actionResumeRun,
  type RunActionResult,
} from "@/app/learn/quiz-run-actions";
import type { RunReview, RunView } from "@/lib/assembler/run-types";
import type { LevelChange } from "./LevelBanner";
import { FlowFrame, Message } from "./FlowFrame";
import { UpgradePrompt } from "./UpgradePrompt";
import { RunEnd } from "./RunEnd";
import { useLeaveGuard } from "./use-leave-guard";
import { useRunHints } from "./use-run-hints";
import type { ShellUser } from "./types";

type Change = LevelChange | null;

/** Once the screen has been drawn as it is now; a hidden page draws nothing, and is not waited for. */
const drawnOnce = () =>
  new Promise<void>((done) => {
    requestAnimationFrame(() => setTimeout(done));
    setTimeout(done, 100);
  });

export function RunPlayer({
  user,
  open,
  initial = null,
  intro,
  ahead,
  onBegin,
  bare = false,
  exitHref,
  lessonHref = null,
  againHref,
  title,
  shuffleSeed,
}: {
  user: ShellUser;
  /** The heading on loading and error screens. */
  title: string;
  /** Starts or resumes the run (a server action bound to this flow). */
  open: () => Promise<RunActionResult<RunView>>;
  initial?: RunView | null;
  /** Shown before a timed run starts; the player opens the run when the student continues. */
  intro?: (start: () => void, pending: boolean) => ReactNode;
  /** Makes the run ready while the intro is read, so its button opens the first question. */
  ahead?: () => Promise<RunActionResult<RunView>>;
  /** The student pressed the intro's button, and the run is here. */
  onBegin?: (run: RunView) => void;
  /** The intro is a whole screen of its own (FlowStage), not a card inside the old shell. */
  bare?: boolean;
  exitHref: string;
  lessonHref?: string | null;
  againHref?: string;
  /** Orders the choices as the portal's player does (play/RunPlay.tsx), for the runs the portal also plays: the
   *  Mistake Log shows those under the shuffled letters, wherever they were answered. */
  shuffleSeed?: string;
}) {
  const [run, setRun] = useState<RunView | null>(initial);
  const [error, setError] = useState<{ text: string; limit?: boolean } | null>(null);
  const [pending, setPending] = useState(false);
  // Level changes outside practice sets are kept for the end screen, not shown mid-run.
  const [changes, setChanges] = useState<LevelChange[]>([]);
  const [started, setStarted] = useState(!intro || !!initial);
  const busy = useRef(false);

  const call = useCallback(async <T,>(work: () => Promise<RunActionResult<T>>) => {
    if (busy.current) return null;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const result = await work();
      if (!result.ok) {
        setError({ text: result.error, limit: result.limit });
        return null;
      }
      return result.value;
    } catch {
      setError({ text: NOT_SENT });
      return null;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }, []);

  const made = useRef<Promise<RunActionResult<RunView>> | null>(null);
  const begin = useCallback(async () => {
    setStarted(true);
    const early = made.current;
    made.current = null;
    const next = await call(async () => {
      const r = await early?.catch(() => null);
      return r?.ok ? r : open();
    });
    if (!next) return;
    onBegin?.(next);
    // made ready ahead, it is here at once, and the quiz screen takes a slow phone a second to build: the button
    // says so first
    await drawnOnce();
    setRun(next);
  }, [call, open, onBegin]);

  useEffect(() => {
    if (!run && started) void begin();
    else if (!run && ahead) made.current = ahead();
    // Open once on arrival; later opens come from the student's own action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // every answer in and the finish still being saved: busy, asking again until it is finished
  const finishing = !!run && isFinishing(run);
  const [stuck, setStuck] = useState(0);
  const runId = run?.id;
  useEffect(() => {
    if (!finishing || !runId) return;
    let live = true;
    setError(null);
    void untilFinished(
      async () => {
        const r = await actionResumeRun({ runId });
        return r.ok ? r.value : null;
      },
      () => live
    ).then((done) => {
      if (!live) return;
      if (done) setRun(done);
      else setError({ text: NOT_SENT });
    });
    return () => {
      live = false;
    };
  }, [finishing, runId, stuck]);

  // a start screen on the frosted stage frames itself, and stays up, loading, until the questions
  // are there, so nothing of the old shell flashes between Start and the first question
  if (intro && bare && (!started || (!run && !error)))
    return intro(() => void begin(), pending || started);
  if (!started && intro)
    return (
      <FlowFrame user={user} title={title}>
        {intro(() => void begin(), pending)}
      </FlowFrame>
    );
  if (error?.limit)
    return (
      <FlowFrame user={user} title={title}>
        <UpgradePrompt text={error.text} back={{ href: exitHref, label: "Back" }} />
      </FlowFrame>
    );
  if (!run)
    return (
      <FlowFrame user={user} title={title}>
        {error ? (
          <Message
            title="Something went wrong"
            text={error.text}
            action={{ onClick: () => void begin(), label: "Try again" }}
            back={{ href: exitHref, label: "Back" }}
          />
        ) : (
          <Message
            title="Getting your questions ready"
            text="One moment."
            busy
            feeling="thinking"
          />
        )}
      </FlowFrame>
    );
  if (finishing)
    return (
      <FlowFrame user={user} title={title}>
        {error ? (
          <Message
            title="Something went wrong"
            text={error.text}
            action={{ onClick: () => setStuck((n) => n + 1), label: "Try again" }}
            back={{ href: exitHref, label: "Back" }}
          />
        ) : (
          <Message title={title} text="One moment." busy />
        )}
      </FlowFrame>
    );
  if (run.completedAt)
    return (
      <RunEnd
        user={user}
        run={run}
        exitHref={exitHref}
        lessonHref={lessonHref}
        againHref={againHref}
        changes={changes}
      />
    );
  return run.grading === "instant" ? (
    <InstantRun
      run={run}
      onChange={(c) => setChanges((old) => [...old, c])}
      setRun={setRun}
      call={call}
      error={error?.text ?? null}
      exitHref={exitHref}
      shuffleSeed={shuffleSeed}
    />
  ) : (
    <TimedRun
      run={run}
      setRun={setRun}
      call={call}
      pending={pending}
      error={error?.text ?? null}
      exitHref={exitHref}
      user={user}
      shuffleSeed={shuffleSeed}
    />
  );
}

type Caller = <T>(work: () => Promise<RunActionResult<T>>) => Promise<T | null>;

function useStudentState(ids: string) {
  const [student, setStudent] = useState<{
    hasTutor: boolean;
    saved: Record<string, "bookmark" | "tutor_flag">;
  }>({ hasTutor: false, saved: {} });
  useEffect(() => {
    if (!ids) return;
    actionQuizStudentState({ questionIds: ids.split(",") })
      .then(setStudent)
      .catch(() => undefined);
  }, [ids]);
  return student;
}

function InstantRun({
  run,
  onChange,
  setRun,
  call,
  error,
  exitHref,
  shuffleSeed,
}: {
  run: RunView;
  onChange(change: LevelChange): void;
  setRun(view: RunView): void;
  call: Caller;
  error: string | null;
  exitHref: string;
  shuffleSeed?: string;
}) {
  const router = useRouter();
  const section = run.sections[0];
  const [shown, setShown] = useState(run);
  const [extra, setExtra] = useState<Record<string, RunReview>>({});
  const [after, setAfter] = useState<{ view: RunView; change: Change } | null>(null);
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);
  const hints = useRunHints(run.id);
  const held = useHeldAnswer();
  const questions = shown.sections[0].questions;
  const answeredIndex = questions.findIndex((q) => !shown.reviews[q.id] && !extra[q.id]);
  const currentIndex = answeredIndex === -1 ? questions.length - 1 : answeredIndex;
  const time = useQuestionTime(run.id, after ? undefined : questions[answeredIndex]?.id);
  const student = useStudentState(questions.map((q) => q.id).join(","));

  const pickKept = usePickedKept(run.id, questions[answeredIndex]?.id);

  function submit(questionId: string, picked: string) {
    const answer = held.answerFor(questionId, picked);
    if (after || !answer.trim()) return;
    return call(() =>
      sendAnswer({
        runId: run.id,
        questionId,
        answer,
        seconds: time.seconds(Date.now()),
        usedHint: hints.used(questionId),
      })
    ).then((saved) => {
      if (!saved) {
        held.missed(questionId, answer, () => void latest.current(questionId, answer));
        return;
      }
      held.heard(questionId, answer, isClose(saved) ? undefined : saved.review.studentAnswer);
      if (isClose(saved)) return "close" as const;
      setExtra((old) => ({ ...old, [questionId]: saved.review }));
      setAfter({ view: saved.view, change: saved.change });
      if (saved.change && run.kind !== "practice-set") onChange(saved.change);
    });
  }
  const latest = useRef(submit);
  useEffect(() => {
    latest.current = submit;
  });

  function next() {
    if (after) {
      if (after.view.completedAt) clearWorkspaces(run.id);
      setRun(after.view);
      setShown(after.view);
      setAfter(null);
      setReviewIndex(null);
      time.restart();
      return;
    }
    void call(() => actionResumeRun({ runId: run.id })).then((view) => {
      if (view) {
        setRun(view);
        setShown(view);
        // none was open, so the one that comes is new; one still open keeps the time it had
        if (answeredIndex === -1) time.restart();
      }
    });
  }

  const reviews = { ...shown.reviews, ...extra };
  const current = questions[currentIndex];
  const reviewed = current ? reviews[current.id] : undefined;
  const index = reviewIndex ?? (reviewed && after ? currentIndex : currentIndex);
  const subject =
    run.kind === "daily-ten"
      ? (current && shown.sections[0].topics[current.id] && current.subject) || section.subject
      : section.subject;
  return (
    <QuizShell
      mode={modeFor(run.kind === "daily-ten" ? "daily" : "catalog", { hasTutor: student.hasTutor })}
      questions={questions}
      total={section.total}
      attemptKey={run.id}
      onSignals={(signals) => void actionNoteAnswerSignals(signals)}
      index={index}
      section={run.kind === "daily-ten" ? "Daily 10" : run.title}
      /* Only a skill's own practice names its topic: anywhere else it gives the answer away
         (founder, 2026-11-08). */
      topic={
        run.kind === "practice-set" && current ? shown.sections[0].topics[current.id] : undefined
      }
      reviews={reviews}
      saved={student.saved}
      hasCalculator={subject === "math"}
      shuffleSeed={shuffleSeed}
      onHint={hints.take}
      hintsOpen={shown.hints}
      onNavigate={(i) => {
        if (i > currentIndex) return void next();
        setReviewIndex(i === currentIndex ? null : i);
      }}
      onSelectAnswer={pickKept}
      sentId={held.id}
      onSubmit={(id, answer) => submit(id, answer)}
      onFinish={() => next()}
      onExit={() => router.push(exitHref)}
      onToggleBookmark={(id, on) => actionSetBookmark({ questionId: id, on })}
      onRemoveTutorFlag={(id) => actionRemoveTutorFlag({ questionId: id })}
      onFlagForTutor={(id, note) =>
        actionFlagForTutor({ questionId: id, nodeId: run.scope ?? run.kind, note: note || null })
      }
      onReportProblem={(id, note) =>
        actionReportProblem({ questionId: id, nodeId: run.scope ?? run.kind, note })
      }
      feedback={
        // No news during a quiz: nothing about levels is said until it is over (founder, 2026-11-17).
        <QuizAlert
          text={error ?? (held.answeredElsewhere(questions[index]?.id) ? ANSWERED_ELSEWHERE : null)}
        />
      }
    />
  );
}

function TimedRun({
  run,
  setRun,
  call,
  pending,
  error,
  exitHref,
  user,
  shuffleSeed,
}: {
  run: RunView;
  setRun(view: RunView): void;
  call: Caller;
  /** A call is on its way. */
  pending: boolean;
  error: string | null;
  exitHref: string;
  user: ShellUser;
  shuffleSeed?: string;
}) {
  const router = useRouter();
  const sectionIndex = run.current ?? 0;
  const section = run.sections[sectionIndex];
  const [breakDone, setBreakDone] = useState<string | null>(null);
  // each answer is saved on the server as it is given (kept-answers.ts), one section at a time
  const attemptKey = `${run.id}:${section.key}`;
  const kept = useRef<{ key: string; answers: KeptAnswers } | null>(null);
  if (kept.current?.key !== attemptKey)
    kept.current = {
      key: attemptKey,
      answers: keepAnswers({
        runId: run.id,
        attemptKey,
        questionIds: section.questions.map((q) => q.id),
        picked: run.picked,
      }),
    };
  const answers = kept.current.answers;
  /** A section left part way opens on the first question with no answer yet, not back at its start. */
  const opensAt = () => {
    const given = answers.answers();
    const open = section.questions.findIndex((q) => !given[q.id]);
    return open < 0 ? section.questions.length - 1 : open;
  };
  const [index, setIndex] = useState(opensAt);
  useEffect(() => {
    answers.flush();
    return answers.stop;
  }, [answers]);
  const startedAt = useRef(Date.now());
  const student = useStudentState(section.questions.map((q) => q.id).join(","));
  // a section already begun (a reload, or answered on another device) opens on its question: its clock runs
  const begun = section.breakBefore && section.questions.some((q) => run.picked?.[q.id]?.answer);
  useLayoutEffect(() => {
    if (sectionBegun(attemptKey)) setBreakDone(section.key);
  }, [attemptKey, section.key]);
  const onBreak = section.breakBefore && !begun && breakDone !== section.key && sectionIndex > 0;
  // the level check asks before every way out; the other timed runs ask at their Exit button
  const guarded = run.kind === "diagnostic";
  const guard = useLeaveGuard(guarded, exitHref);
  // in a tab that never saw the section its clock goes on too, never from full again
  useSectionClock(guarded && !onBreak ? attemptKey : null, () => ({
    given: Object.values(answers.given()),
    seconds: section.seconds ?? 60,
  }));
  const asking = guard.asking ? (
    <LeaveDialog
      title="Leave your level check?"
      text={
        onBreak ? `Your answers are saved. ${section.title} starts when you come back.` : undefined
      }
      onStay={guard.stay}
      onLeave={guard.leave}
    />
  ) : null;

  useEffect(() => {
    setIndex(opensAt());
    startedAt.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section.key]);

  // the section whose clock ran out: it is sent until it arrives (hand-in.ts)
  const over = useRef<string | null>(null);
  // what is handed in: the section as it stood at Submit, then as it stood when the clock ran out
  const handed = useRef<HandedIn | null>(null);
  const onScreen = useRef(true);
  useEffect(() => {
    onScreen.current = true;
    return () => void (onScreen.current = false);
  }, []);
  // time is up and it did not get through: said while it is sent again
  const [missed, setMissed] = useState(false);

  const {
    over: elsewhere,
    merged,
    look,
  } = useElsewhere({
    runId: run.id,
    section: sectionIndex,
    more: sectionIndex < run.sections.length - 1,
    answers,
    handingIn: () => pending || over.current === section.key,
  });

  function finish(timeUp: boolean) {
    if (pending && !timeUp) return;
    // by the clock on screen, which goes on through a reload and does not run during the break
    const used = Date.now() - sectionStart(attemptKey, startedAt.current);
    const asItStands: HandedIn = {
      runId: run.id,
      sectionKey: section.key,
      answers: answers.answers(),
      given: answers.given(),
      seconds: Math.min(section.seconds ?? 86400, Math.max(0, Math.round(used / 1000))),
    };
    handed.current = asItStands;
    if (timeUp) over.current = section.key;
    void call(() =>
      handIn(() => handed.current ?? asItStands, {
        timeUp: () => over.current === section.key,
        here: () => onScreen.current,
        onMissed: () => setMissed(true),
      })
    ).then((view) => {
      if (!view) return;
      setMissed(false);
      clearWorkspaces(attemptKey);
      answers.forget();
      setRun(view);
    });
  }

  if (elsewhere)
    return (
      <FlowFrame user={user} title={run.title}>
        <Message
          title={elsewhere.view ? `${section.title} is done` : "This one is closed"}
          text={
            elsewhere.view
              ? `You submitted ${section.title} on another page or device.${
                  elsewhere.lost || sectionIndex === run.sections.length - 1
                    ? missedWords(elsewhere.lost)
                    : " Answers given here after that do not count."
                }`
              : "You started this again on another page or device."
          }
          action={{
            label: elsewhere.view ? "Continue" : "Close",
            onClick: () => {
              if (!elsewhere.view) return router.push(exitHref);
              clearWorkspaces(attemptKey);
              answers.forget();
              setRun(elsewhere.view);
            },
          }}
        />
      </FlowFrame>
    );
  if (onBreak)
    return (
      <FlowFrame user={user} title={run.title} over={asking}>
        <Message
          title={run.kind === "diagnostic" ? "Halfway to your score" : "Take a break"}
          text={
            run.kind === "diagnostic"
              ? `${run.sections[sectionIndex - 1].title} is done. ${section.questions.length} ${section.title} questions to go, then you see your estimated SAT score.`
              : `You finished ${run.sections[sectionIndex - 1].title.replace(/, Module \d/, "")}. Stand up, drink some water, and come back when you are ready. ${section.title} is next.`
          }
          action={{ onClick: () => setBreakDone(section.key), label: `Start ${section.title}` }}
        />
      </FlowFrame>
    );
  return (
    <QuizShell
      mode={modeFor(run.kind === "diagnostic" ? "diagnostic" : "timed", {
        baseSeconds: section.seconds ?? 60,
        hasTutor: student.hasTutor,
      })}
      questions={section.questions}
      total={section.total}
      attemptKey={attemptKey}
      onSignals={(signals) => void actionNoteAnswerSignals(signals)}
      index={index}
      section={section.title}
      topic={undefined}
      reviews={{}}
      saved={student.saved}
      hasCalculator={section.subject === "math"}
      shuffleSeed={shuffleSeed}
      onNavigate={setIndex}
      onSelectAnswer={(id, answer) => answers.pick(id, answer)}
      answers={merged}
      onCheck={look}
      onFinish={(why) => finish(why === "time")}
      onExit={guarded ? guard.ask : () => router.push(exitHref)}
      asking={guarded ? asking : undefined}
      onToggleBookmark={(id, on) => actionSetBookmark({ questionId: id, on })}
      onRemoveTutorFlag={(id) => actionRemoveTutorFlag({ questionId: id })}
      onFlagForTutor={(id, note) =>
        actionFlagForTutor({ questionId: id, nodeId: run.kind, note: note || null })
      }
      onReportProblem={(id, note) =>
        actionReportProblem({ questionId: id, nodeId: run.kind, note })
      }
      submitting={pending}
      feedback={<QuizAlert text={error ?? (missed ? NOT_SENT : null)} />}
    />
  );
}
