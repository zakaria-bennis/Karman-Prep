"use client";
import { useRef } from "react";
import { actionTakeHint } from "@/app/learn/quiz-run-actions";

/** A run's hints for its quiz screen: `take` brings them and has the press counted; `used` is whether this
 *  page saw a hint opened, for an answer sent before (or without) the server's own note. */
export function useRunHints(runId: string) {
  const seen = useRef(new Set<string>());
  return {
    used: (questionId: string) => seen.current.has(questionId),
    take: async (questionId: string, count: number) => {
      seen.current.add(questionId);
      const taken = await actionTakeHint({ runId, questionId, count }).catch(() => null);
      return taken?.ok ? taken.value : null;
    },
  };
}
