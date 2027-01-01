"use client";

// The answers and the step. They are kept in this browser, so leaving and coming back finds them;
// nothing is sent anywhere. A recorded video lives only as long as the page is open.
import { useCallback, useEffect, useRef, useState } from "react";
import { ASKED, askedAt, type AskedAt, type Field, type FieldKey, type Section } from "./ask";
import { parsePhoneNumberFromString } from "libphonenumber-js/min";
import { codeOf } from "./countries";
import { dateText, weekText } from "./lists";
import { zoneFor } from "./where";
import { W } from "./words";

export type At = "open" | AskedAt | "reading" | "math" | "review" | "sent" | "later";
/** In this order, from the name to the last look. */
export const STEPS: readonly At[] = [
  "open",
  ...ASKED.map((x) => x.at),
  "reading",
  "math",
  "review",
  "sent",
];
/** The bar counts these: the two videos are one, and the last look is not counted. */
export const COUNTED: readonly At[] = [...ASKED.map((x) => x.at), "reading"];

export type Take = { url: string | null; seconds: number };
export type Said = string | readonly string[];
export type Answers = Partial<Record<FieldKey, Said>> & {
  adult?: boolean;
  /** Found, not asked (where.ts). */
  zone?: string;
  score?: string;
  resume?: string;
  reading?: Take | null;
  math?: Take | null;
};
export type Key = keyof Answers;
export type Problems = Partial<Record<Key, string>>;
const KEEP = "karman-dev-tutor-application";

export const sectionOf = (at: At): Section | undefined =>
  askedAt(at)?.section ?? (at === "reading" || at === "math" ? "videos" : undefined);
export const text = (v: Said | undefined) =>
  typeof v === "string" ? v.trim() : (v ?? []).join(", ");
export const firstOf = (a: Answers) => text(a.first);
/** Whether it is asked at all: the states are, for the United States only. */
export const asks = (f: Field, a: Answers) =>
  !f.after || text(a[f.after[0] as FieldKey]) === f.after[1];
/** An answer as it is read back in the last look. */
export function readBack(f: Field, a: Answers) {
  const v = a[f.k as FieldKey];
  if (f.kind === "week") return weekText((v as readonly string[] | undefined) ?? []);
  return f.kind === "date" && v ? dateText(text(v)) : text(v);
}

const okEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
function wrong(f: Field, a: Answers): string {
  if (!asks(f, a)) return "";
  const v = text(a[f.k as FieldKey]);
  if (!v) {
    if (f.optional) return "";
    const own = W.errors[f.k as keyof typeof W.errors];
    return own ?? W.errors.one;
  }
  if (f.k === "email" && !okEmail(v)) return W.errors.email;
  // a number from the country they chose, or from any other when it starts with + and that country's code
  if (f.k === "phone" && !parsePhoneNumberFromString(v, codeOf(text(a.country)))?.isPossible())
    return W.errors.phone;
  return "";
}
/** What is missing on a screen, key by key, in the order it is seen. */
function missing(at: At, a: Answers): [Key, string][] {
  const found = (askedAt(at)?.fields ?? []).map((f): [Key, string] => [
    f.k as FieldKey,
    wrong(f, a),
  ]);
  if (at === "you") found.push(["adult", a.adult ? "" : W.errors.adult]);
  if (at === "files")
    found.unshift(
      ["score", a.score ? "" : W.errors.score],
      ["resume", a.resume ? "" : W.errors.resume]
    );
  return found;
}

/** How light it is over the lake: a little more with every answer. */
export function dayOf(at: At, a: Answers) {
  if (at === "sent") return 1;
  if (at === "later") return 0.74;
  let [all, got] = [0, 0];
  for (const f of ASKED.flatMap((x): readonly Field[] => x.fields))
    if (!f.optional && asks(f, a)) {
      all += 1;
      got += wrong(f, a) ? 0 : 1;
    }
  const more = [
    a.adult,
    a.score,
    a.score,
    a.resume,
    a.resume,
    a.reading,
    a.reading,
    a.math,
    a.math,
  ];
  return 0.02 + (0.64 * (got + more.filter(Boolean).length)) / (all + more.length);
}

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
  /** The part of it that is being changed from the last look: when it is done, the last look is next. */
  const mending = useRef<Section | null>(null);

  // what was here last time, once the page is up
  useEffect(() => {
    if (!start.keep) return;
    try {
      const was = JSON.parse(localStorage.getItem(KEEP) ?? "null") as { at: At; a: Answers } | null;
      if (!was || !firstOf(was.a) || !STEPS.includes(was.at) || was.at === "sent") return;
      // only what is still asked: an answer to a question that has gone goes with it
      const asked: string[] = [
        ...ASKED.flatMap((x) => x.fields.map((f) => f.k)),
        ...["adult", "zone", "score", "resume"],
      ];
      setA(Object.fromEntries(Object.entries(was.a).filter(([k]) => asked.includes(k))));
      setAt(was.at === "review" || was.at === "math" ? "reading" : was.at);
      setBack(true);
    } catch {
      /* a private window keeps nothing */
    }
  }, [start.keep]);
  useEffect(() => {
    if (!start.keep || (at === "open" && !firstOf(a))) return;
    try {
      localStorage.setItem(KEEP, JSON.stringify({ at, a: { ...a, reading: null, math: null } }));
    } catch {
      /* as above */
    }
  }, [a, at, start.keep]);

  const set = useCallback(<K extends Key>(k: K, v: Answers[K]) => {
    setA((was) => {
      const now = { ...was, [k]: v };
      if (k === "country" && v !== was.country) delete now.state;
      if (k === "country" || k === "state") now.zone = zoneFor(text(now.country), text(now.state));
      return now;
    });
    setProblems((p) => ({ ...p, [k]: "" }));
  }, []);
  const say = useCallback((k: Key, t: string) => setProblems((p) => ({ ...p, [k]: t })), []);
  const check = useCallback(
    (k: Key) => say(k, missing(at, a).find(([x]) => x === k)?.[1] ?? ""),
    [a, at, say]
  );
  const go = useCallback((to: At) => {
    setBack(false);
    setAt(to);
  }, []);
  /** To a part of it from the last look, and back there when it is done. */
  const mend = useCallback(
    (part: Section) => {
      mending.current = part;
      go(STEPS.find((x) => sectionOf(x) === part) ?? "you");
    },
    [go]
  );
  const onward = useCallback(() => {
    const to = STEPS[STEPS.indexOf(at) + 1];
    if (mending.current && sectionOf(to) !== mending.current) {
      mending.current = null;
      go("review");
    } else go(to);
  }, [at, go]);
  const before = useCallback(() => {
    const to = STEPS[STEPS.indexOf(at) - 1];
    if (mending.current && sectionOf(to) !== mending.current) {
      mending.current = null;
      go("review");
    } else go(to);
  }, [at, go]);
  const next = useCallback((): Key | null => {
    const found = missing(at, a);
    setProblems((p) => ({ ...p, ...Object.fromEntries(found) }));
    const bad = found.find(([, t]) => t)?.[0] ?? null;
    if (!bad) onward();
    return bad;
  }, [a, at, onward]);
  const fresh = useCallback(() => {
    try {
      localStorage.removeItem(KEEP);
    } catch {
      /* nothing was kept */
    }
    setA({});
    setProblems({});
    go("open");
  }, [go]);
  return { at, a, problems, back, set, say, check, go, mend, onward, before, next, fresh };
}
export type Application = ReturnType<typeof useApplication>;
