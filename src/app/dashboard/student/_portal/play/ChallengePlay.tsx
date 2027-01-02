"use client";
// The two challenge questions of the day (founder, 2026-11-20: one Reading and Writing question and
// one Math question a day, every plan; Free answers one of the two). Real questions, graded on the
// server as they are answered (actionAnswerChallenge); when the day's last open one is answered the
// multiplier moves and the coins are banked, and the player carries the quiz into the ending.
import { useEffect, useRef, useState } from "react";
import { QuizAlert } from "@/components/learn/quiz-shell/QuizAlert";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { usePlayViewer } from "./playViewer";
import { modeFor } from "@/lib/quiz/mode";
import { isClose } from "@/lib/quiz-session";
import type { StudentQuizReview } from "@/types/quiz";
import {
  actionAnswerChallenge,
  type ChallengeDone,
  type ChallengeToday,
} from "@/app/learn/play-actions";
import { challengeResultViews } from "./challenge-results";
import type { ChallengeResultView } from "./end-view";
import { say } from "../say";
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
  // both of the day's, so the one left after a reload is "2 of 2": it opens at the first not answered yet
  const playing = today.questions;
  const questions = playing.map((q) => q.question);
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      playing.findIndex((q) => today.open.includes(q.subject))
    )
  );
  const [reviews, setReviews] = useState(() => earlier(today));
  const [done, setDone] = useState<ChallengeDone | null>(null);
  const [busy, setBusy] = useState(false);
  useReadyEnd(index >= questions.length - 1);
  // each student's own: on a shared computer the next one found the last one's answer picked, and their clock running
  const viewer = usePlayViewer();
  const attemptKey = `challenge-${today.day}${viewer ? `-${viewer}` : ""}`;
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
          // answered first in another tab or on another device: that answer stands, and is the one shown
          const stands = graded.review.studentAnswer;
          if (stands && stands !== answer)
            say("You answered this one already. Your first answer counts.");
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
