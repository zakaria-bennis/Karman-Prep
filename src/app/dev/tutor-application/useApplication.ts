"use client";

// The answers and the step. They are kept in this browser, so leaving and coming back finds them;
// nothing is sent anywhere. A recorded video lives only as long as the page is open.
import { useCallback, useEffect, useRef, useState } from "react";
import { W } from "./words";

export type At = "open" | "you" | "files" | "video" | "review" | "sent" | "later";
export const STEPS: readonly At[] = ["open", "you", "files", "video", "review", "sent"];
export type Video = { url: string | null; seconds: number };
export interface Answers {
  name: string;
  email: string;
  adult: boolean;
  score: string;
  resume: string;
  video: Video | null;
}
export type Key = keyof Answers;
export type Problems = Partial<Record<Key, string>>;
export const NONE: Answers = {
  name: "",
  email: "",
  adult: false,
  score: "",
  resume: "",
  video: null,
};
const KEEP = "karman-dev-tutor-application";

const okEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
/** How light it is over the lake: a little more with every answer. */
export function dayOf(at: At, a: Answers) {
  if (at === "sent") return 1;
  if (at === "later") return 0.74;
  const n = [a.name.trim().length > 1, okEmail(a.email), a.adult, a.score, a.resume, a.video];
  return n.reduce<number>(
    (sum, x, i) => sum + (x ? [0.07, 0.07, 0.07, 0.12, 0.12, 0.17][i] : 0),
    0.02
  );
}
const CHECKS: Record<Key, (a: Answers) => string> = {
  name: (a) => (a.name.trim().length > 1 ? "" : W.errors.name),
  email: (a) => (okEmail(a.email) ? "" : W.errors.email),
  adult: (a) => (a.adult ? "" : W.errors.adult),
  score: (a) => (a.score ? "" : W.errors.score),
  resume: (a) => (a.resume ? "" : W.errors.resume),
  video: (a) => (a.video ? "" : W.errors.video),
};
const NEEDS: Partial<Record<At, Key[]>> = {
  you: ["name", "email", "adult"],
  files: ["score", "resume"],
  video: ["video"],
};

export interface Start {
  at: At;
  answers: Answers;
  /** False for the pictures: nothing is read from this browser or kept in it. */
  keep: boolean;
  back?: boolean;
}

export function useApplication(start: Start) {
  const [at, setAt] = useState<At>(start.at);
  const [a, setA] = useState<Answers>(start.answers);
  const [problems, setProblems] = useState<Problems>({});
  const [back, setBack] = useState(!!start.back);
  const from = useRef<At>("open");

  // what was here last time, once the page is up
  useEffect(() => {
    if (!start.keep) return;
    try {
      const was = JSON.parse(localStorage.getItem(KEEP) ?? "null") as {
        at: At;
        a: Answers;
      } | null;
      if (!was || !was.a.name || was.at === "sent" || was.at === "later") return;
      setA({ ...NONE, ...was.a, video: null });
      setAt(was.at === "review" ? "video" : was.at);
      setBack(true);
    } catch {
      /* a private window keeps nothing */
    }
  }, [start.keep]);
  useEffect(() => {
    if (!start.keep || (at === "open" && !a.name)) return;
    try {
      localStorage.setItem(KEEP, JSON.stringify({ at, a: { ...a, video: null } }));
    } catch {
      /* as above */
    }
  }, [a, at, start.keep]);

  const set = useCallback(<K extends Key>(k: K, v: Answers[K]) => {
    setA((was) => ({ ...was, [k]: v }));
    setProblems((p) => ({ ...p, [k]: "" }));
  }, []);
  const say = useCallback((k: Key, text: string) => setProblems((p) => ({ ...p, [k]: text })), []);
  const check = useCallback((k: Key) => say(k, CHECKS[k](a)), [a, say]);
  const go = useCallback((to: At) => {
    setBack(false);
    setAt((was) => {
      from.current = was;
      return to;
    });
  }, []);
  /** On to the next step, or back to looking it over when that is where a change was asked for. */
  const next = useCallback((): Key | null => {
    const needs = NEEDS[at] ?? [];
    const found = Object.fromEntries(needs.map((k) => [k, CHECKS[k](a)])) as Problems;
    setProblems((p) => ({ ...p, ...found }));
    const bad = needs.find((k) => found[k]) ?? null;
    if (!bad) go(from.current === "review" && a.video ? "review" : STEPS[STEPS.indexOf(at) + 1]);
    return bad;
  }, [a, at, go]);
  const fresh = useCallback(() => {
    try {
      localStorage.removeItem(KEEP);
    } catch {
      /* nothing was kept */
    }
    setA(NONE);
    setProblems({});
    go("open");
  }, [go]);
  return { at, a, problems, back, set, say, check, go, next, fresh };
}
export type Application = ReturnType<typeof useApplication>;
export const firstOf = (name: string) => name.trim().split(/\s+/)[0] ?? "";
