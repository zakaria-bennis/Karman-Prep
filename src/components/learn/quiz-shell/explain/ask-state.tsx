"use client";
// The ask bar's talk, a question at a time (founder, 2026-12-22): what was asked and answered on each
// question stays while the quiz is open, so going back to one brings its answers back. Whether there is a
// bar at all is the server's word (AskBarOn, set by the student's layout), never worked out here.
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AskResult } from "@/lib/question-ask/ask";

const On = createContext(false);

/** The server's switch (questionAskOn), read once by the layout every quiz sits in. */
export function AskBarOn({ on, children }: { on: boolean; children: ReactNode }) {
  return <On.Provider value={on}>{children}</On.Provider>;
}

export type AskTurn = { from: "student" | "karman"; text: string };
/** What a host does with a question: the run's own server action, with its run and its shuffle. */
export type AskHost = (
  questionId: string,
  question: string,
  earlier: AskTurn[]
) => Promise<AskResult>;

export type AskAbout = {
  turns: readonly AskTurn[];
  /** Waiting for an answer. */
  asking: boolean;
  /** Questions left today, once the server has said. */
  left: number | null;
  /** The last one did not go through: its words, to try again. */
  failed: string | null;
  /** The turn whose answer has just come, so it is written out once and not again on coming back. */
  fresh: number | null;
  ask(question: string): void;
};

type Talk = Pick<AskAbout, "asking" | "failed" | "fresh"> & { turns: AskTurn[] };
const NONE: Talk = { turns: [], asking: false, failed: null, fresh: null };
/** As many of the earlier turns as the server takes (question-ask/model.ts MAX_EARLIER). */
const EARLIER = 6;

/** The ask bar for one question; undefined when it is off or the host has nowhere to send it. */
export function useAskAbout(questionId: string | undefined, host: AskHost | undefined) {
  const on = useContext(On);
  const [talks, setTalks] = useState<Record<string, Talk>>({});
  const [left, setLeft] = useState<number | null>(null);
  const busy = useRef(new Set<string>());
  const hostRef = useRef(host);
  hostRef.current = host;
  const latest = useRef(talks);
  latest.current = talks;
  const ask = useCallback((id: string, words: string) => {
    const send = hostRef.current;
    const question = words.trim();
    if (!send || !question || busy.current.has(id)) return;
    busy.current.add(id);
    const before = latest.current[id] ?? NONE;
    const put = (change: (t: Talk) => Talk) =>
      setTalks((all) => ({ ...all, [id]: change(all[id] ?? NONE) }));
    put((t) => ({
      turns: [...t.turns, { from: "student", text: question }],
      asking: true,
      failed: null,
      fresh: null,
    }));
    /** Taken back: the words return to the bar. */
    const drop = (failed: string | null) =>
      put((t) => ({ turns: t.turns.slice(0, -1), asking: false, failed, fresh: null }));
    send(id, question, before.turns.slice(-EARLIER))
      .then((r) => {
        if (r.ok) {
          setLeft(r.left);
          put((t) => ({
            turns: [...t.turns, { from: "karman", text: r.reply }],
            asking: false,
            failed: null,
            fresh: t.turns.length,
          }));
        } else if (r.why === "limit") {
          setLeft(0);
          drop(null);
        } else drop(question);
      })
      .catch(() => drop(question))
      .finally(() => busy.current.delete(id));
  }, []);
  return useMemo<AskAbout | undefined>(() => {
    if (!on || !host || !questionId) return undefined;
    const talk = talks[questionId] ?? NONE;
    return { ...talk, left, ask: (question) => ask(questionId, question) };
  }, [on, !!host, questionId, talks, left, ask]); // eslint-disable-line react-hooks/exhaustive-deps
}
