"use client";
// The two challenge questions of the day (founder, 2026-11-20: one Reading and Writing question and
// one Math question a day, every plan; Free answers one of the two). Real questions, graded on the
// server as they are answered (actionAnswerChallenge); when the day's last open one is answered the
// multiplier moves and the coins are banked, and the player carries the quiz into the ending.
import { useEffect, useRef, useState } from "react";
import { QuizAlert } from "@/components/learn/quiz-shell/QuizAlert";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { modeFor } from "@/lib/quiz/mode";
import { isClose } from "@/lib/quiz-session";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import {
  actionAnswerChallenge,
  type ChallengeDone,
  type ChallengeToday,
} from "@/app/learn/play-actions";
import { challengeResultViews } from "./challenge-results";
import type { ChallengeResultView } from "./end-view";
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
  const playing = today.questions.filter((q) => today.open.includes(q.subject));
  const questions = playing.map((q) => q.question);
  const [index, setIndex] = useState(0);
  const [reviews, setReviews] = useState<Record<string, StudentQuizReview>>({});
  const [done, setDone] = useState<ChallengeDone | null>(null);
  const [busy, setBusy] = useState(false);
  const attemptKey = `challenge-${today.day}`;
  const unsent = useUnsent(attemptKey);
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
  return (
    <QuizShell
      mode={modeFor("skill", { hasTutor: false, hints: false })}
      questions={questions}
      total={questions.length}
      attemptKey={attemptKey}
      startedAtMs={unsent.startedAtMs}
      clockHeldAt={unsent.clockHeldAt}
      feedback={<QuizAlert text={unsent.textAt(index)} tries={unsent.tries} />}
      index={index}
      section="Challenge"
      reviews={reviews}
      hasCalculator={questions[index]?.subject === "math"}
      shuffleSeed={today.seed}
      noWorld={noWorld}
      forwardOnly
      onNavigate={setIndex}
      onExit={onExit}
      onSubmit={async (id, answer) => {
        const item = playing.find((p) => p.question.id === id);
        if (!item || busy || reviews[id]) return;
        setBusy(true);
        const at = unsent.sentAt();
        // what was worked up to the first press; a time away while it waited is not taken off again
        const activeMs = waiting.current ?? workedMs(at);
        try {
          const r = await actionAnswerChallenge({
            subject: item.subject,
            day: today.day,
            questionId: id,
            answer,
            activeMs,
          });
          if (!r.ok) return onError(r.error);
          shownAt.current.away += unsent.through();
          waiting.current = null;
          const graded = r.value;
          if (isClose(graded)) return "close";
          setReviews((old) => ({ ...old, [id]: graded.review }));
          if (graded.done) setDone(graded.done);
        } catch {
          waiting.current = activeMs;
          unsent.missed(index, at);
        } finally {
          setBusy(false);
        }
      }}
      onFinish={() => {
        // today's answers from an earlier visit too, so the ending shows each question in the
        // letters the student saw (the seed is theirs for good) and Review holds both
        const all = { ...earlier(today), ...reviews };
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

/** The ending's Review (founder, 2026-11-24: "review = look only"): both questions as they were
 *  graded, with their explanations, back and forth freely; Finish or Exit returns to the ending. */
export function ChallengeLook({
  questions,
  reviews,
  seed,
  day,
  onDone,
}: {
  questions: StudentQuizQuestion[];
  reviews: Record<string, StudentQuizReview>;
  seed: string;
  day: string;
  onDone(): void;
}) {
  const [index, setIndex] = useState(0);
  return (
    <QuizShell
      mode={modeFor("skill", { hasTutor: false })}
      questions={questions}
      total={questions.length}
      attemptKey={`challenge-look-${day}`}
      index={index}
      section="Challenge"
      reviews={reviews}
      hasCalculator={false}
      shuffleSeed={seed}
      noWorld
      onNavigate={setIndex}
      onExit={onDone}
      onFinish={onDone}
    />
  );
}
