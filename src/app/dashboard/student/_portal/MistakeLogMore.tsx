"use client";
// What can still be done with a past question, under its explanation: ask about it, and after a miss try a
// new one like it. Both need the run the answer was given in, which the server checks again; an answer whose
// run kept no copy of its question has neither. Whether there are any at all is the server's word (the layout).
import type { ReactNode } from "react";
import { actionAskAboutQuestion } from "@/app/learn/question-ask-actions";
import { useAskAbout, type AskAbout } from "@/components/learn/quiz-shell/explain/ask-state";
import { RemixButton } from "@/components/learn/remix/RemixButton";
import { useRemixOn } from "@/components/learn/remix/remix-on";
import type { Asked } from "./mistakeLogData";
import { usePlay } from "./play/usePlay";

/** The run a past answer was given in: its id in the log is "r:<run>:<place>" (lib/portal/mistakes.ts). */
export const runOf = (id: string): string | null => /^r:([0-9a-f-]{36}):\d+$/.exec(id)?.[1] ?? null;

export function useMistakeMore(q: Asked | null | undefined): {
  ask?: AskAbout;
  after?: ReactNode;
  /** Opens an activity over the portal: a review of mistakes (MistakeLogFix.tsx). */
  play: ReturnType<typeof usePlay>["play"];
  /** The new question, or the review, over the portal while it is open. */
  layer: ReactNode;
} {
  const { layer, play } = usePlay();
  const remixOn = useRemixOn();
  const runId = q?.kept ? runOf(q.id) : null;
  const questionId = runId ? q?.questionId : undefined;
  const ask = useAskAbout(questionId, (id, question, earlier) =>
    actionAskAboutQuestion({ runId, questionId: id, question, earlier })
  );
  return {
    ask,
    after:
      remixOn && runId && questionId && !q?.right ? (
        <RemixButton
          key={questionId}
          runId={runId}
          questionId={questionId}
          onOpen={(remixId, from) => play({ kind: "remix", remixId }, from)}
        />
      ) : undefined,
    play,
    layer,
  };
}
