"use client";
// The two challenge questions of the day (founder, 2026-11-20: one Reading and Writing question and
// one Math question a day, every plan; Free answers one of the two). Real questions, graded on the
// server as they are answered (actionAnswerChallenge); when the day's last open one is answered the
// multiplier moves and the coins are banked, and the player carries the quiz into the ending.
import { useEffect, useRef, useState } from "react";
import { ANSWERED_ELSEWHERE, QuizAlert } from "@/components/learn/quiz-shell/QuizAlert";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { usePlayViewer } from "./playViewer";
import { modeFor } from "@/lib/quiz/mode";
import { isClose } from "@/lib/quiz-session";
import type { StudentQuizReview } from "@/types/quiz";
import { sendChallenge } from "@/lib/quiz/hand-in";
import { useHeldAnswer } from "@/lib/quiz/use-held-answer";
import { usePickedKept } from "@/lib/quiz/use-picked-kept";
import type { ChallengeDone, ChallengeToday } from "@/app/learn/play-actions";
import { challengeResultViews } from "./challenge-results";
import type { ChallengeResultView } from "./end-view";
import { useReadyEnd } from "./useReadyEnd";
import { useUnsent } from "./useUnsent";

export function ChallengePlay({
  today,
  noWorld,
  onFinished,
  onExit,
  onError,
}: {
  today: ChallengeToday;
  /** The host keeps its own picture behind the glass (the challenge's city). */
  noWorld?: boolean;
  onFinished(result: {
    answers: { ok: boolean; skill: string }[];
    done: ChallengeDone | null;
    results: ChallengeResultView[];
    /** Each question as graded, for the ending's look-only Review. */
    reviews: Record<string, StudentQuizReview>;
  }): void;
  onExit(): void;
  onError(text: string): void;
}) {
  // one answered on an earlier visit today stands in its place, graded, and the other comes after it
  const [reviews, setReviews] = useState(() => earlier(today));
  const playing = today.questions.filter(
    (q) => today.open.includes(q.subject) || today.answered[q.subject]
  );
  const questions = playing.map((q) => q.question);
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      playing.findIndex((q) => !today.answered[q.subject])
    )
  );
  const [done, setDone] = useState<ChallengeDone | null>(null);
  const busy = useRef(false);
  useReadyEnd(index >= questions.length - 1);
  // each student's own: on a shared computer the next one found the last one's answer picked, and their clock running
  const viewer = usePlayViewer();
  const attemptKey = `challenge-${today.day}${viewer ? `-${viewer}` : ""}`;
  const unsent = useUnsent(attemptKey);
  const held = useHeldAnswer();
  const pickKept = usePickedKept(attemptKey, questions[index]?.id);
  // time on each question while the page is in view, sent with the answer for the ending's
  // "average" (the shell's own record runs only for saved runs)
  const shownAt = useRef({ at: Date.now(), away: 0, hiddenAt: 0 });
  /** The time worked on an answer that has not got through yet. */
  const waiting = useRef<number | null>(null);
  useEffect(() => {
    shownAt.current = { at: Date.now(), away: 0, hiddenAt: 0 };
  }, [index]);
  useEffect(() => {
    const seen = () => {
      const t = shownAt.current;
      if (document.hidden) t.hiddenAt = Date.now();
      else if (t.hiddenAt) {
        t.away += Date.now() - t.hiddenAt;
        t.hiddenAt = 0;
      }
    };
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, []);
  const workedMs = (now: number) => {
    const t = shownAt.current;
    return Math.max(0, Math.min(86_400_000, now - t.at - t.away));
  };
  async function submit(id: string, picked: string) {
    const item = playing.find((p) => p.question.id === id);
    if (!item || busy.current || reviews[id]) return;
    busy.current = true;
    const answer = held.answerFor(id, picked);
    const at = unsent.sentAt();
    // what was worked up to the first press; a time away while it waited is not taken off again
    const activeMs = waiting.current ?? workedMs(at);
    try {
      const r = await sendChallenge({
        subject: item.subject,
        day: today.day,
        questionId: id,
        answer,
        activeMs,
      });
      const kept = r.ok && !isClose(r.value) ? r.value.review.studentAnswer : undefined;
      held.heard(id, answer, kept);
      if (!r.ok) return onError(r.error);
      shownAt.current.away += unsent.through();
      waiting.current = null;
      const graded = r.value;
      if (isClose(graded)) return "close" as const;
      setReviews((old) => ({ ...old, [id]: graded.review }));
      if (graded.done) setDone(graded.done);
    } catch {
      waiting.current = activeMs;
      unsent.missed(index, at);
      held.missed(id, answer, () => void latest.current(id, answer));
    } finally {
      busy.current = false;
    }
  }
  const latest = useRef(submit);
  useEffect(() => {
    latest.current = submit;
  });

  return (
    <QuizShell
      mode={modeFor("skill", { hasTutor: false, hints: false })}
      questions={questions}
      total={questions.length}
      attemptKey={attemptKey}
      startedAtMs={unsent.startedAtMs}
      clockHeldAt={unsent.clockHeldAt}
      feedback={
        <QuizAlert
          text={
            unsent.textAt(index) ??
            (held.answeredElsewhere(questions[index]?.id) ? ANSWERED_ELSEWHERE : null)
          }
          tries={unsent.tries}
        />
      }
      index={index}
      section="Challenge"
      reviews={reviews}
      hasCalculator={questions[index]?.subject === "math"}
      shuffleSeed={today.seed}
      noWorld={noWorld}
      forwardOnly
      onNavigate={setIndex}
      onExit={onExit}
      onSelectAnswer={pickKept}
      sentId={held.id}
      onSubmit={submit}
      onFinish={() => {
        // today's answers from an earlier visit are among them, so the ending shows each question in the
        // letters the student saw (the seed is theirs for good) and Review holds both
        const all = reviews;
        const every = today.questions.map((q) => q.question);
        onFinished({
          // the day's own count, not only what was answered since it was last opened
          answers: today.questions.flatMap((q) => {
            const { id } = q.question;
            const ok = all[id]?.isCorrect ?? done?.results.find((r) => r.questionId === id)?.ok;
            if (ok === undefined) return [];
            return [{ ok, skill: q.subject === "math" ? "Math" : "Reading and Writing" }];
          }),
          done,
          results: done ? challengeResultViews(done.results, every, all, today.seed) : [],
          reviews: all,
        });
      }}
    />
  );
}

/** Today's answers from an earlier visit, by question. */
function earlier(today: ChallengeToday): Record<string, StudentQuizReview> {
  const out: Record<string, StudentQuizReview> = {};
  for (const q of today.questions) {
    const r = today.answered[q.subject];
    if (r) out[q.question.id] = r;
  }
  return out;
}
