"use client";
// "Check my work" for one question (founder, 2026-12-24): what there is to check, and what came of it. A
// check stays while the quiz is open, so going back to a question brings it back and nothing is read twice.
import { useCallback, useContext, useMemo, useRef, useState } from "react";
import type { WorkInput, WorkResult } from "@/lib/quiz/check-work/work";
import { typedFor } from "@/lib/quiz/calculator-trail";
import type { QuestionWorkspace } from "@/lib/quiz/workspace";
import { makeQuestionKey } from "@/components/calculator/question-key";
import { QuizSwitches } from "../explain/ask-state";
import { drawnOn, erasedOf, pictureOf, type Drawn } from "./picture";

export type WorkPieces = NonNullable<WorkInput["pieces"]>;
/** Sent with its run by the host (send-ask.ts checkWorkFrom). */
export type WorkHost = (
  questionId: string,
  work: Partial<Pick<WorkInput, "calculator" | "picture" | "pieces">>
) => Promise<WorkResult>;

export type WorkDone = Extract<WorkResult, { ok: true }>;
export type WorkCheck = {
  state: "idle" | "checking" | "done" | "failed";
  done: WorkDone | null;
  check(): void;
  /** The pieces as the student has put them right. */
  correct(pieces: WorkPieces): void;
};
type Kept = { state: WorkCheck["state"]; done: WorkDone | null };

const wroteOn = (ws: QuestionWorkspace | undefined) =>
  !!ws && (ws.ink.strokes.length > 0 || erasedOf(ws).length > 0);

const panesOf = () => document.querySelectorAll<HTMLElement>("[data-quiz-shell] [data-quiz-pane]");

export function useWorkCheck({
  questionId,
  attemptKey,
  ws,
  missed,
  host,
}: {
  questionId: string | undefined;
  attemptKey: string;
  ws: QuestionWorkspace | undefined;
  /** It has been answered, and wrong. */
  missed: boolean;
  host: WorkHost | undefined;
}): { check: WorkCheck | undefined; remember(): void } {
  const { work: on } = useContext(QuizSwitches);
  const [all, setAll] = useState<Record<string, Kept>>({});
  const drawn = useRef(new Map<string, Drawn>());
  const busy = useRef(new Set<string>());
  const wsRef = useRef(ws);
  wsRef.current = ws;
  const hostRef = useRef(host);
  hostRef.current = host;

  const look = useCallback((): Drawn | null => {
    const w = wsRef.current;
    return w ? drawnOn(panesOf(), w) : null;
  }, []);
  /** Just before the answer goes in: the explanation moves the page about, and the writing with it. */
  const remember = useCallback(() => {
    if (!on || !questionId || !wroteOn(wsRef.current)) return;
    const now = look();
    if (now) drawn.current.set(questionId, now);
  }, [on, questionId, look]);

  const send = useCallback(
    async (id: string, pieces?: WorkPieces) => {
      const go = hostRef.current;
      if (!go || busy.current.has(id)) return;
      busy.current.add(id);
      const put = (k: Partial<Kept>) =>
        setAll((a) => ({ ...a, [id]: { ...(a[id] ?? { done: null, state: "idle" }), ...k } }));
      put({ state: "checking" });
      try {
        const lines = drawn.current.get(id) ?? look();
        const picture = pieces || !lines ? null : pictureOf(lines);
        const calculator = typedFor(makeQuestionKey(attemptKey, id)).slice(-30);
        const r = await go(id, {
          calculator,
          ...(pieces ? { pieces } : picture ? { picture } : {}),
        });
        put(r.ok ? { state: "done", done: r } : { state: "failed" });
      } catch {
        put({ state: "failed" });
      } finally {
        busy.current.delete(id);
      }
    },
    [attemptKey, look]
  );

  const wrote = wroteOn(ws);
  const here = on && !!host && missed && !!questionId;
  // the calculator's lines are in the tab's storage: looked at once, when the explanation opens
  const typed = useMemo(
    () => here && typedFor(makeQuestionKey(attemptKey, questionId)).length > 0,
    [here, attemptKey, questionId]
  );
  const kept = questionId ? all[questionId] : undefined;
  const check = useMemo<WorkCheck | undefined>(
    () =>
      here && (wrote || typed)
        ? {
            state: kept?.state ?? "idle",
            done: kept?.done ?? null,
            check: () => void send(questionId),
            correct: (pieces) => void send(questionId, pieces),
          }
        : undefined,
    [here, wrote, typed, kept, questionId, send]
  );
  return { check, remember };
}
