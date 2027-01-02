"use client";
// One portal activity on the real quiz screen (QuizShell), on a run the server keeps (src/lib/play):
// a skill set, the Daily 10, endless mode and a review grade each answer as it is given; a time trial
// grades its module when it is submitted or its time runs out, and a mistake set when all of it is handed in. When the run is finished it hands the
// finished run to the player (PlayLayer.tsx), which carries the quiz into the ending.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { missedWords } from "@/lib/quiz/late-words";
import { hasLimit } from "@/lib/quiz/near-limit";
import { useElsewhere } from "@/lib/quiz/use-elsewhere";
import play from "./play.module.css";
import { ANSWERED_ELSEWHERE, NOT_SENT, QuizAlert } from "@/components/learn/quiz-shell/QuizAlert";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { modeFor } from "@/lib/quiz/mode";
import { isClose } from "@/lib/quiz-session";
import { handIn, sendAnswer, within, type HandedIn } from "@/lib/quiz/hand-in";
import { useHeldAnswer } from "@/lib/quiz/use-held-answer";
import { usePickedKept } from "@/lib/quiz/use-picked-kept";
import { keepAnswers, type KeptAnswers } from "@/lib/quiz/kept-answers";
import { clockOffset as offsetOf, useClockWatch, useSetBack } from "@/lib/quiz/server-clock";
import { keepSpent, keptSpent, openTimes, type OpenTimes } from "@/lib/quiz/open-times";
import { isFinishing } from "@/lib/quiz/until-finished";
import { useQuestionTime } from "@/lib/quiz/use-question-time";
import {
  clearWorkspaces,
  keepFeedback,
  keepIndex,
  keptFeedback,
  keptIndex,
} from "@/lib/quiz/workspace";
import { actionNoteAnswerSignals, actionResumeRun } from "@/app/learn/quiz-run-actions";
import {
  actionFlagForTutor,
  actionQuizStudentState,
  actionRemoveTutorFlag,
  actionReportProblem,
  actionSetBookmark,
} from "@/app/learn/saved-question-actions";
import { actionUseSecondChance } from "@/app/learn/play-actions";
import { askFrom, checkWorkFrom } from "@/components/learn/quiz-shell/explain/send-ask";
import { useRemixHere } from "@/components/learn/remix/useRemixHere";
import { leftToAnswer } from "@/lib/play/left-to-answer";
import { practiceOver } from "../classPractice";
import { usePortalData } from "../portalData";
import { takeNew, useGenerated } from "./useGenerated";
import { useReadyEnd } from "./useReadyEnd";
import { useUnsent } from "./useUnsent";
import type { RunReview, RunView } from "@/lib/assembler/run-types";
import { useRunHints } from "@/components/quiz-flows/use-run-hints";
import type { NoteSignals } from "@/lib/quiz/signals";

type Saved = Record<string, "bookmark" | "tutor_flag">;

/** The student's bookmarks and whether they have a tutor, for the questions on screen. Each question
 *  is asked about once: an endless run adds a question at a time, and asking again for all of them
 *  put one more action in front of every answer (actions run one at a time). The quiz keeps its own
 *  changes to the marks on top of these. */
function useStudentState(ids: string) {
  const [student, setStudent] = useState<{ hasTutor: boolean; saved: Saved }>({
    hasTutor: false,
    saved: {},
  });
  const asked = useRef(new Set<string>());
  useEffect(() => {
    const fresh = takeNew(asked.current, ids);
    if (!fresh.length) return;
    actionQuizStudentState({ questionIds: fresh })
      .then((found) =>
        setStudent((now) => ({ hasTutor: found.hasTutor, saved: { ...now.saved, ...found.saved } }))
      )
      .catch(() => fresh.forEach((id) => asked.current.delete(id)));
  }, [ids]);
  return student;
}

export type RunPlayProps = {
  view: RunView;
  /** Orders each student's answer choices (the same order every time for this student). */
  seed: string;
  /** Second chances held (skill sets only). */
  secondChances?: number;
  /** How far the server's clock is ahead of this device's (ms; openActivity.ts clockOffset). */
  clockOffset?: number;
  /** How long each question of a time trial was open, by the round's own clock (for its pacing bars). */
  onOpenTimes?(ms: Record<string, number>): void;
  onFinished(view: RunView): void;
  /** Every answer is in and the finish is still being saved: the layer waits for it. */
  onFinishing(view: RunView): void;
  /** How many of its questions are answered (activities graded one at a time). */
  onProgress?(answered: number, total: number): void;
  onExit(): void;
  /** An answer still on its way when the student left has arrived. */
  onLate?(): void;
  /** `limit`: the plan's questions are used up, so trying again would only fail again. */
  onError(text: string, limit?: boolean): void;
};

/** How long Exit waits for an answer on its way. */
const EXIT_WAITS_MS = 4_000;

export function RunPlay(props: RunPlayProps) {
  return props.view.grading === "instant" ? <InstantPlay {...props} /> : <TimedPlay {...props} />;
}

function InstantPlay({
  view,
  seed,
  secondChances = 0,
  onFinished,
  onFinishing,
  onProgress,
  onExit,
  onLate,
  onError,
}: RunPlayProps) {
  const [shown, setShown] = useState(view);
  const [extra, setExtra] = useState<Record<string, RunReview>>({});
  const [after, setAfter] = useState<RunView | null>(null);
  // reopened after a reload with an answer's feedback on screen (Next not pressed): back on it
  const [reviewIndex, setReviewIndex] = useState<number | null>(() => {
    const id = keptFeedback(view.id);
    const at =
      id && view.reviews[id] ? view.sections[0].questions.findIndex((q) => q.id === id) : -1;
    return at >= 0 ? at : null;
  });
  // the question a Second chance put right, as the server keeps it: after a reload it still shows
  // put right, and none is offered again
  const [rescued, setRescued] = useState<Record<string, true>>(() =>
    view.rescued ? { [view.rescued]: true } : {}
  );
  // second chances spent here; those held can arrive after the first question (PlayLayer asks then)
  const [spent, setSpent] = useState(0);
  const chances = Math.max(0, secondChances - spent);
  const busy = useRef(false);
  /** Said by the server once an endless run has used the plan's last question. */
  const usedUp = useRef<string | undefined>(view.usedUp);
  const [uncounted, setUncounted] = useState<string | null>(null);
  const unsent = useUnsent(shown.id);
  const held = useHeldAnswer();
  const hints = useRunHints(shown.id);
  const section = shown.sections[0];
  const questions = section.questions;
  const reviews = { ...shown.reviews, ...extra };
  const open = questions.findIndex((q) => !reviews[q.id]);
  const currentIndex = open === -1 ? questions.length - 1 : open;
  const time = useQuestionTime(shown.id, after ? undefined : questions[open]?.id, unsent.sentAt);
  // the next question too, once an answer brings it: its marks are asked while the student reads the
  // feedback, not when Next is pressed
  const ids = [...questions, ...(after?.sections[0]?.questions ?? [])].map((q) => q.id).join(",");
  const student = useStudentState(ids);
  const generated = useGenerated(ids);
  const endless = isEndless(shown);
  const isSaved = `Your ${endless ? "run" : "set"} is saved.`;
  const freeLeft = usePortalData()?.access?.questionsLeft;
  const misses = Object.values(reviews).filter((r) => !r.isCorrect).length;
  const remix = useRemixHere(shown.id);
  const answered = Object.keys(reviews).length;
  // an endless run ends with its third miss, everything else with its last question
  useReadyEnd(endless ? misses >= 2 : section.total - answered <= 1);
  const tell = useRef(onProgress);
  useEffect(() => {
    tell.current = onProgress;
  });
  useEffect(() => tell.current?.(answered, section.total), [answered, section.total]);

  const pickKept = usePickedKept(shown.id, questions[open]?.id);

  async function submit(questionId: string, picked: string) {
    const answer = held.answerFor(questionId, picked);
    if (busy.current || after || !answer.trim()) return;
    busy.current = true;
    const missed = (at: number, text?: string) => {
      unsent.missed(currentIndex, at, text);
      held.missed(questionId, answer, () => void latest.current(questionId, answer));
    };
    const at = unsent.sentAt();
    try {
      const saved = await sendAnswer({
        runId: shown.id,
        questionId,
        answer,
        seconds: time.seconds(at),
        usedHint: hints.used(questionId),
        limited: (endless && hasLimit(freeLeft)) || undefined,
      });
      // nothing was refused: the same answer may go through, so the question stays
      if (!saved.ok && saved.passing) return missed(at, saved.error);
      const kept = saved.ok && !isClose(saved.value) ? saved.value.review.studentAnswer : undefined;
      held.heard(questionId, answer, kept);
      // the last of the plan's questions went to another device while this one stood open: it says so here
      // first, and the offer comes with the next Submit
      if (!saved.ok && saved.limit && !uncounted) return setUncounted(saved.error);
      if (!saved.ok)
        return onError(
          // left at the limit it is still open: it goes on from here on Pro
          saved.limit ? `${saved.error} ${isSaved}` : saved.error,
          saved.limit
        );
      time.skip(unsent.through());
      const graded = saved.value;
      if (isClose(graded)) return "close";
      setExtra((old) => ({ ...old, [questionId]: graded.review }));
      setAfter(graded.view);
      usedUp.current = graded.usedUp;
      keepFeedback(shown.id, questionId);
    } catch {
      missed(at);
    } finally {
      busy.current = false;
    }
  }
  const latest = useRef(submit);
  useEffect(() => {
    latest.current = submit;
  });

  // the answer on its way: a student who leaves meanwhile finds it counted
  const sending = useRef<Promise<unknown> | null>(null);
  const send = (questionId: string, answer: string) => {
    const sent = submit(questionId, answer);
    sending.current = sent.finally(() => (sending.current = null));
    return sent;
  };
  const [exiting, setExiting] = useState(false);
  async function exit() {
    if (sending.current) {
      setExiting(true);
      await within(sending.current, EXIT_WAITS_MS, null);
    }
    onExit();
  }
  const late = useRef(onLate);
  useEffect(() => {
    late.current = onLate;
  });
  // left by the browser's Back, or after the longest wait: the page under it reads again once it is in
  useEffect(() => () => void sending.current?.then(() => late.current?.()), []);

  /** The plan's last question was answered: the next could not be counted, so it is not shown. */
  const outOfQuestions = (words: string) => onError(`${words} ${isSaved}`, true);

  async function next() {
    if (after) {
      if (after.completedAt || isFinishing(after)) {
        clearWorkspaces(shown.id);
        return after.completedAt ? onFinished(after) : onFinishing(after);
      }
      // a practice in class ran out of time on this question: it was the last (classPractice.ts)
      if (practiceOver(shown.scope)) return onExit();
      if (usedUp.current) return outOfQuestions(usedUp.current);
      setShown(after);
      setAfter(null);
      setReviewIndex(null);
      keepFeedback(shown.id, null);
      time.restart();
      return;
    }
    const resumed = await actionResumeRun({ runId: shown.id }).catch(() => null);
    if (!resumed) return unsent.missed(index, unsent.sentAt());
    if (!resumed.ok) return onError(resumed.error);
    time.skip(unsent.through());
    if (resumed.value.completedAt) return onFinished(resumed.value);
    if (isFinishing(resumed.value)) return onFinishing(resumed.value);
    if (resumed.value.usedUp) return outOfQuestions(resumed.value.usedUp);
    setShown(resumed.value);
    // none was open, so the one that comes is new; one still open keeps the time it had
    if (open === -1) time.restart();
  }

  const index = reviewIndex ?? currentIndex;
  const current = questions[currentIndex];
  const daily = shown.kind === "daily-ten";
  const isSet = shown.kind === "practice-set" && !endless && shown.scope?.startsWith("set72:");
  if (remix.open) return remix.open;
  const onScreen = questions[index]?.id;
  return (
    <QuizShell
      mode={modeFor(daily ? "daily" : "skill", { hasTutor: student.hasTutor })}
      questions={questions}
      total={endless ? questions.length : section.total}
      attemptKey={shown.id}
      startedAtMs={unsent.startedAtMs}
      clockHeldAt={unsent.clockHeldAt}
      feedback={
        <QuizAlert
          text={
            unsent.textAt(index) ??
            (uncounted && !after && index === open
              ? `${uncounted} This answer is not counted. ${isSaved}`
              : held.answeredElsewhere(onScreen)
                ? ANSWERED_ELSEWHERE
                : null)
          }
          tries={unsent.tries}
        />
      }
      onSignals={(signals: NoteSignals) => void actionNoteAnswerSignals(signals)}
      index={index}
      section={daily ? "Daily 10" : endless ? "Endless" : shown.title}
      // only a skill's own set names its topic: anywhere else it gives the answer away
      topic={isSet && current ? shown.title : undefined}
      reviews={reviews}
      saved={student.saved}
      hasCalculator={(current?.subject ?? section.subject) === "math"}
      shuffleSeed={seed}
      generated={generated}
      onHint={hints.take}
      hintsOpen={shown.hints}
      onAsk={askFrom({ runId: shown.id, seed })}
      onCheckWork={checkWorkFrom({ runId: shown.id })}
      explanationAfter={
        onScreen && reviews[onScreen]?.isCorrect === false ? remix.under(onScreen) : undefined
      }
      endless={endless ? { hearts: 3, lost: Math.min(3, misses) } : undefined}
      rescued={rescued}
      rescue={
        isSet && chances > 0 && !Object.keys(rescued).length
          ? {
              left: chances,
              onUse: async (questionId: string) => {
                const r = await actionUseSecondChance({ runId: shown.id, questionId });
                // refused: the quiz says it did not go through, and the student stays in the set
                if (!r.ok) return false;
                setRescued({ [questionId]: true });
                setSpent((n) => n + 1);
                // a set that already finished comes back with its level worked out again
                if (after?.completedAt && r.value.completedAt) setAfter(r.value);
                return true;
              },
            }
          : undefined
      }
      onNavigate={(i) => {
        if (i > currentIndex) return void next();
        if (i === currentIndex && !after && usedUp.current) return outOfQuestions(usedUp.current);
        if (i === currentIndex) {
          // the last answer's feedback was up again after a reload: the open question is first seen now
          if (!after && keptFeedback(shown.id)) time.restart();
          keepFeedback(shown.id, null);
        }
        setReviewIndex(i === currentIndex ? null : i);
      }}
      onSelectAnswer={pickKept}
      sentId={held.id}
      onSubmit={send}
      onFinish={() => void next()}
      exiting={exiting}
      onExit={() => void exit()}
      onToggleBookmark={(id, on) => actionSetBookmark({ questionId: id, on })}
      onRemoveTutorFlag={(id) => actionRemoveTutorFlag({ questionId: id })}
      onFlagForTutor={(id, note) =>
        actionFlagForTutor({
          questionId: id,
          nodeId: shown.scope ?? shown.kind,
          note: note || null,
        })
      }
      onReportProblem={(id, note) =>
        actionReportProblem({ questionId: id, nodeId: shown.scope ?? shown.kind, note })
      }
    />
  );
}

/** An endless run's scope starts "endless:" (src/lib/play/server/play-runs.ts). */
export const isEndless = (view: Pick<RunView, "scope">) => !!view.scope?.startsWith("endless:");

/** Less than this left is the end of the time. */
const EARLY_MS = 2_000;
/** The longest the end of a round waits for the server's clock to be read again. */
const REREAD_GIVES_UP_MS = 8_000;

function TimedPlay({
  view,
  seed,
  clockOffset = 0,
  onOpenTimes,
  onFinished,
  onFinishing,
  onExit,
  onError,
}: RunPlayProps) {
  const section = view.sections[view.current ?? 0];
  const attemptKey = `${view.id}:${section.key}`;
  // the question on screen survives a reload (Safari killing the page): it reopens there. On another
  // device it opens at the first question with no answer yet
  const [index, setIndex] = useState(() =>
    keptIndex(
      attemptKey,
      section.questions.length,
      Math.max(
        0,
        section.questions.findIndex((q) => !view.picked?.[q.id])
      )
    )
  );
  useEffect(() => keepIndex(attemptKey, index), [attemptKey, index]);
  // each answer is saved on the server as it is given (kept-answers.ts). The answers picked before a
  // reload, here or on another device, are known from the first render: the clock can run out before
  // the quiz screen reports them
  const kept = useRef<KeptAnswers | null>(null);
  kept.current ??= keepAnswers({
    runId: view.id,
    attemptKey,
    questionIds: section.questions.map((q) => q.id),
    picked: view.picked,
    offset: clockOffset,
  });
  const answers = kept.current;
  useEffect(() => {
    answers.flush();
    return answers.stop;
  }, [answers]);
  // a time trial's clock is the server's: the round started when the server made it (a trial is
  // one round), read on this device's clock through the offset measured as the run arrived, so a
  // reload never gives back time and a device clock that is off never takes any. A clock set during
  // the round is noticed, and the offset measured again
  const [start] = useState(() => {
    const at = Date.parse(view.startedAt);
    return Number.isFinite(at) ? at : Date.now() + clockOffset;
  });
  const [read, setRead] = useState({ offset: clockOffset });
  const reread = useCallback(async () => {
    const r = await actionResumeRun({ runId: view.id });
    if (!r.ok) return null;
    const offset = offsetOf(r.value);
    answers.setOffset(offset);
    setRead({ offset });
    return offset;
  }, [view.id, answers]);
  const clockMoved = useClockWatch(read, reread);
  const clock = { offset: read.offset + useSetBack(read) };
  // each question's own time: the clock runs for whichever question is on screen. Kept in the tab as a
  // question is left and as the page goes, so a reload goes on from it
  const spent = useRef<Record<string, number> | null>(null);
  spent.current ??= keptSpent(attemptKey);
  const shownAt = useRef(performance.now());
  // the same by the round's clock, for the bars on the ending (open-times.ts)
  const open = useRef<OpenTimes | null>(null);
  open.current ??= openTimes(attemptKey, {
    start,
    end: start + (section.seconds ?? Infinity) * 1000,
    fresh: !Object.keys(view.picked ?? {}).length,
  });
  const offset = useRef(clock.offset);
  useEffect(() => {
    offset.current = clock.offset;
    answers.setOffset(clock.offset);
  }, [clock.offset, answers]);
  useReadyEnd(index >= section.questions.length - 1);
  const onNow = section.questions[index]?.id;
  useEffect(() => {
    if (onNow) open.current?.show(onNow, Date.now() + offset.current);
  }, [onNow]);
  const busy = useRef(false);
  // the clock ran out: the round is sent until it arrives
  const over = useRef(false);
  // what is handed in: the round as it stood at Submit, then as it stood when the clock ran out
  const handed = useRef<HandedIn | null>(null);
  const onScreen = useRef(true);
  useEffect(() => {
    onScreen.current = true;
    return () => void (onScreen.current = false);
  }, []);
  const [sending, setSending] = useState(false);
  // the round did not get through: said where Submit was pressed, until the student moves on
  const [missed, setMissed] = useState(false);
  // Submit was pressed with this many questions still empty: half of it is never handed in
  const [left, setLeft] = useState(0);
  const leave = () => {
    const id = section.questions[index]?.id;
    const now = performance.now();
    const times = (spent.current ??= {});
    if (id) times[id] = (times[id] ?? 0) + (now - shownAt.current);
    shownAt.current = now;
    keepSpent(attemptKey, times);
  };
  const going = useRef(leave);
  useEffect(() => {
    going.current = leave;
  });
  useEffect(() => {
    const goes = () => going.current();
    const hides = () => void (document.hidden && goes());
    window.addEventListener("pagehide", goes);
    document.addEventListener("visibilitychange", hides);
    return () => {
      window.removeEventListener("pagehide", goes);
      document.removeEventListener("visibilitychange", hides);
    };
  }, []);
  const ids = useMemo(() => section.questions.map((q) => q.id).join(","), [section.questions]);
  const student = useStudentState(ids);
  const generated = useGenerated(ids);

  const secondsAt = (offset: number) =>
    Math.min(86400, Math.max(0, Math.round((Date.now() + offset - start) / 1000)));
  const asItStands = (): HandedIn => {
    leave();
    return {
      runId: view.id,
      sectionKey: section.key,
      answers: answers.answers(),
      given: answers.given(),
      seconds: secondsAt(clock.offset),
      times: Object.fromEntries(
        Object.entries(spent.current ?? {}).map(([id, ms]) => [
          id,
          Math.min(86400, Math.round(ms / 1000)),
        ])
      ),
    };
  };

  const {
    over: elsewhere,
    merged,
    look,
  } = useElsewhere({
    runId: view.id,
    section: view.current ?? 0,
    answers,
    handingIn: () => busy.current || over.current,
  });
  // the time ran out while this device had no connection, and the round was closed without its last answers
  const [dropped, setDropped] = useState<{ view: RunView; lost: number } | null>(null);
  const goOn = () => {
    clearWorkspaces(attemptKey);
    answers.forget();
    const now = dropped?.view ?? elsewhere?.view;
    if (!now) return onExit();
    if (now.completedAt) onFinished(now);
    else onFinishing(now);
  };

  /** Hands the round in. One that did not get through leaves the student in it with every answer, to send
   *  again; once the time is up it is sent again by itself. */
  async function finish(timeUp: boolean) {
    if (busy.current && !timeUp) return;
    let round = asItStands();
    const empty = section.questions.filter((q) => !round.answers[q.id]?.trim()).length;
    if (!timeUp && empty) return setLeft(empty);
    handed.current = round;
    if (timeUp) over.current = true;
    if (busy.current) return;
    // 0:00 on a clock that has just been set is no end of the round: the server says what is left
    if (timeUp && clockMoved()) {
      busy.current = true;
      const read = reread().catch(() => null);
      const offset = (await within(read, REREAD_GIVES_UP_MS, null)) ?? clock.offset;
      busy.current = false;
      const left = start + (section.seconds ?? 0) * 1000 - (Date.now() + offset);
      if (left > EARLY_MS) {
        over.current = false;
        return;
      }
      round = { ...round, seconds: secondsAt(offset) };
      handed.current = round;
    }
    onOpenTimes?.(open.current?.upTo(start + round.seconds * 1000) ?? {});
    // time ran out with nothing answered (left open, then reopened after its limit): no blank round
    // is saved; the quiz closes, and the next Start sets the round aside and begins a new one
    if (timeUp && !Object.keys(round.answers).length) return onExit();
    busy.current = true;
    setSending(true);
    setMissed(false);
    const unsaved = answers.unsent() > 0;
    setLeft(0);
    try {
      const done = await handIn(() => handed.current ?? round, {
        timeUp: () => over.current,
        here: () => onScreen.current,
        onMissed: () => setMissed(true),
      });
      if (!done.ok && done.left) return setLeft(done.left);
      if (!done.ok) return onScreen.current ? onError(done.error, done.limit) : undefined;
      clearWorkspaces(attemptKey);
      answers.forget();
      if (!onScreen.current) return;
      const mine = Object.entries((handed.current ?? round).answers);
      const theirs = done.value.reviews;
      const lost = unsaved
        ? mine.filter(([id, a]) => a && theirs[id] && theirs[id].studentAnswer !== a).length
        : 0;
      if (lost) return setDropped({ view: done.value, lost });
      if (done.value.completedAt) onFinished(done.value);
      else onFinishing(done.value);
    } catch {
      setMissed(true);
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  const set = section.seconds === null;
  const quiz = (
    <QuizShell
      mode={
        section.seconds === null
          ? modeFor("held", { hasTutor: student.hasTutor })
          : modeFor("timed", { baseSeconds: section.seconds, hasTutor: student.hasTutor })
      }
      questions={section.questions}
      total={section.total}
      attemptKey={attemptKey}
      startedAtMs={start - clock.offset}
      onSignals={(signals: NoteSignals) => void actionNoteAnswerSignals(signals)}
      index={index}
      section={section.seconds === null ? view.title : "Time trial"}
      unit={section.seconds === null ? "set" : "round"}
      reviews={{}}
      saved={student.saved}
      hasCalculator={(section.questions[index]?.subject ?? section.subject) === "math"}
      shuffleSeed={seed}
      generated={generated}
      onNavigate={(next) => {
        leave();
        setMissed(false);
        setLeft(0);
        setIndex(next);
      }}
      onSelectAnswer={(id, answer) => answers.pick(id, answer)}
      answers={merged}
      onCheck={look}
      onFinish={(why) => void finish(why === "time")}
      submitting={sending}
      feedback={<QuizAlert text={missed ? NOT_SENT : left ? leftToAnswer(left) : null} />}
      onExit={onExit}
      onToggleBookmark={(id, on) => actionSetBookmark({ questionId: id, on })}
      onRemoveTutorFlag={(id) => actionRemoveTutorFlag({ questionId: id })}
      onFlagForTutor={(id, note) =>
        actionFlagForTutor({ questionId: id, nodeId: view.kind, note: note || null })
      }
      onReportProblem={(id, note) =>
        actionReportProblem({ questionId: id, nodeId: view.kind, note })
      }
    />
  );
  return (
    <>
      <div inert={!!(elsewhere || dropped) || undefined} style={{ display: "contents" }}>
        {quiz}
      </div>
      {(elsewhere || dropped) && (
        <div className={play.over}>
          <div className={play.veil} aria-hidden="true" />
          <div className={`${play.wait} ${play.said}`} role="alert">
            <p>
              {dropped
                ? `Time ran out.${missedWords(dropped.lost)}`
                : elsewhere?.view
                  ? `You submitted this ${set ? "set" : "round"} on another page or device.${missedWords(elsewhere.lost)}`
                  : `You started this again on another page or device, so this one is closed.`}
            </p>
            <div className={play.row}>
              <button type="button" className={play.go} onClick={goOn} autoFocus>
                {dropped || elsewhere?.view ? "Continue" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
