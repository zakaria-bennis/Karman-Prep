"use client";
// "Check my work" for one question (founder, 2026-12-24): what there is to check, and what came of it. A
// check stays while the quiz is open, so going back to a question brings it back and nothing is read twice.
import { useCallback, useContext, useMemo, useRef, useState } from "react";
import type { PhoneLook } from "@/lib/quiz/check-work/by-phone";
import type { WorkInput, WorkResult } from "@/lib/quiz/check-work/work";
import { typedFor } from "@/lib/quiz/calculator-trail";
import type { QuestionWorkspace } from "@/lib/quiz/workspace";
import { makeQuestionKey } from "@/components/calculator/question-key";
import { QuizSwitches } from "../explain/ask-state";
import { sendUpright } from "./photo";
import { drawnOn, erasedOf, pictureOf, type Drawn } from "./picture";

export type WorkPieces = NonNullable<WorkInput["pieces"]>;
type Sent = Partial<Pick<WorkInput, "calculator" | "picture" | "pieces">>;
/** Sent with its run by the host (send-ask.ts checkWorkFrom). */
export type WorkHost = {
  check(questionId: string, work: Sent): Promise<WorkResult>;
  /** A code for the student's phone, for this question; null when none can be had. */
  openCode(questionId: string, work: Sent): Promise<{ id: string; code: string } | null>;
  lookAt(id: string): Promise<PhoneLook>;
};

export type WorkDone = Extract<WorkResult, { ok: true }>;
export type PhoneCodes = {
  open(): Promise<{ id: string; code: string } | null>;
  look(id: string): Promise<PhoneLook>;
};
/** A photo of paper (AddPhoto.tsx). */
export type PhotoCheck = {
  /** "blank": no math could be read in it. "lost": it never arrived, so nothing is wrong with the photo.
   *  What was there before it stays, unless it was "ok". */
  send(picture: string): Promise<"ok" | "blank" | "away" | "error" | "lost">;
  /** What was found in the photo a phone sent. */
  take(done: WorkDone): void;
  phone: PhoneCodes;
};
export type WorkCheck = {
  /** "away": nothing can be checked now, and trying again at once would not help. */
  state: "idle" | "checking" | "done" | "failed" | "away";
  done: WorkDone | null;
  /** There is work on the screen to check: writing, or the calculator's lines. */
  wrote: boolean;
  /** What is shown was read in a photo. */
  fromPhoto: boolean;
  photo: PhotoCheck;
  check(): void;
  /** The pieces as the student has put them right. */
  correct(pieces: WorkPieces): void;
};
/** `screen`: the lines read in the writing on the screen, which a photo adds to and never replaces. */
type Kept = {
  state: WorkCheck["state"];
  done: WorkDone | null;
  photo?: true;
  screen?: WorkPieces;
  /** Lines put right whose check did not go through: tried again as they are, never read anew. */
  again?: WorkPieces;
};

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
  const allRef = useRef(all);
  allRef.current = all;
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

  const put = useCallback(
    (id: string, k: Partial<Kept>) =>
      setAll((a) => ({ ...a, [id]: { ...(a[id] ?? { done: null, state: "idle" }), ...k } })),
    []
  );
  const typedOn = useCallback(
    (id: string) => typedFor(makeQuestionKey(attemptKey, id)).slice(-30),
    [attemptKey]
  );
  const send = useCallback(
    async (id: string, pieces?: WorkPieces) => {
      const go = hostRef.current;
      if (!go || busy.current.has(id)) return;
      busy.current.add(id);
      put(id, { state: "checking" });
      try {
        const lines = drawn.current.get(id) ?? look();
        const picture = pieces || !lines ? null : pictureOf(lines);
        const r = await go.check(id, {
          calculator: typedOn(id),
          ...(pieces ? { pieces } : picture ? { picture } : {}),
        });
        if (r.ok) put(id, { state: "done", done: r, again: undefined });
        else put(id, { state: r.why === "off" ? "away" : "failed", again: pieces });
      } catch {
        put(id, { state: "failed", again: pieces });
      } finally {
        busy.current.delete(id);
      }
    },
    [typedOn, look, put]
  );

  const photoFor = useCallback(
    (id: string): PhotoCheck => {
      const beside = () => {
        const kept = allRef.current[id];
        const screen = kept?.photo ? kept.screen : (kept?.done?.read as WorkPieces | undefined);
        return { calculator: typedOn(id), ...(screen?.length ? { pieces: screen } : {}) };
      };
      const take = (done: WorkDone, screen = beside().pieces) =>
        put(id, { state: "done", done, photo: true, screen });
      return {
        take,
        async send(picture) {
          const go = hostRef.current;
          if (!go || busy.current.has(id)) return "error";
          busy.current.add(id);
          const before = allRef.current[id]?.state ?? "idle";
          put(id, { state: "checking" });
          const work = beside();
          const r = await sendUpright(
            picture,
            (picture) => go.check(id, { ...work, picture }),
            (r) => (!r.ok && r.why === "turned" ? r.top : undefined)
          ).catch(() => null);
          busy.current.delete(id);
          const unread = r?.ok
            ? r.unread
            : r?.why === "turned"
              ? "blank"
              : r?.why === "off"
                ? "away"
                : "error";
          if (r?.ok && (unread === null || unread === "limit")) {
            take(r, work.pieces);
            return "ok";
          }
          put(id, { state: before });
          if (!r) return "lost";
          return unread === "blank" || unread === "away" ? unread : "error";
        },
        phone: {
          open: async () => (await hostRef.current?.openCode(id, beside())) ?? null,
          look: async (code) => (await hostRef.current?.lookAt(code)) ?? { state: "gone" },
        },
      };
    },
    [put, typedOn]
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
      here
        ? {
            state: kept?.state ?? "idle",
            done: kept?.done ?? null,
            wrote: wrote || typed || !!kept?.again,
            fromPhoto: !!kept?.photo,
            photo: photoFor(questionId),
            check: () => void send(questionId, kept?.again),
            correct: (pieces) => void send(questionId, pieces),
          }
        : undefined,
    [here, wrote, typed, kept, questionId, send, photoFor]
  );
  return { check, remember };
}
