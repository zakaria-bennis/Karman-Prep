"use client";

// The application on this page: the answers, the step, and the saving. Finishing the first screen makes it on the server
// (src/app/(site)/teach/actions.ts); from then on every change is saved there a moment later, and a change that could not
// be saved is kept here and tried again. What another window changed meanwhile comes back with the next save.
import { useCallback, useEffect, useRef, useState } from "react";
import { beginApplication, saveAnswers, startOver } from "@/app/(site)/teach/actions";
import { ASKED, type Field, type FieldKey, type Section } from "@/lib/apply/ask";
import type { Kept, Sent } from "@/lib/apply/kept";
import { dateText, weekText } from "@/lib/apply/lists";
import {
  asks,
  missingAt,
  sectionOf,
  STEPS,
  text,
  wrong,
  type At,
  type Key,
  type Kind,
  type Typed,
} from "@/lib/apply/rules";
import { zoneFor } from "@/lib/apply/where";
import { TEACH as W } from "@/lib/marketing/teach-copy";
import { useFiles, whyNot } from "./useFiles";

export const firstOf = (a: Typed) => text(a.first);
/** An answer as it is read back in the last look. */
export function readBack(f: Field, a: Typed) {
  const v = a[f.k as FieldKey];
  if (f.kind === "week") return weekText((v as readonly string[] | undefined) ?? []);
  return f.kind === "date" && v ? dateText(text(v)) : text(v);
}

/** How light it is over the lake: a little more with every answer. */
export function dayOf(at: At, a: Typed, has: (k: Kind) => boolean) {
  if (at === "sent") return 1;
  let [all, got] = [0, 0];
  for (const f of ASKED.flatMap((x): readonly Field[] => x.fields))
    if (!f.optional && asks(f, a)) {
      all += 1;
      got += wrong(f, a) ? 0 : 1;
    }
  // a file counts as much as two answers
  const more = (["score", "resume", "reading", "math"] as const).filter(has).length * 2;
  return 0.02 + (0.64 * (got + more + Number(!!a.adult))) / (all + 9);
}

const SOON = 900;
type Open = Extract<Kept, { open: true }>;
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? "") === JSON.stringify(b ?? "");

export function useApplication(kept: Kept | null) {
  const open = kept?.open ? kept : null;
  const [at, setAt] = useState<At>(kept && !kept.open ? "sent" : open ? (open.step as At) : "open");
  const [a, setA] = useState<Typed>(open?.answers ?? {});
  const [problems, setProblems] = useState<Partial<Record<Key, string>>>({});
  const [back, setBack] = useState(!!open);
  const [sent, setSent] = useState<Sent | null>(kept && !kept.open ? kept.sent : null);
  const [guest, setGuest] = useState(!!open?.guest);
  const [busy, setBusy] = useState(false);
  /** Something to say about the whole page, not one answer. */
  const [note, setNote] = useState("");
  const [unsaved, setUnsaved] = useState(false);
  /** The part of it that is being changed from the last look: when it is done, the last look is next. */
  const mending = useRef<Section | null>(null);
  const trap = useRef("");

  const say = useCallback((k: Key, t: string) => setProblems((p) => ({ ...p, [k]: t })), []);
  const own = useFiles(open?.files ?? {}, say);
  const { files, setFiles, going } = own;
  const has = useCallback((k: Kind) => !!files[k] || going[k] !== undefined, [files, going]);

  /* ---------- saving ---------- */

  const made = useRef(!!open);
  const rev = useRef(open?.rev ?? 0);
  const step = useRef<At>(at);
  const dirty = useRef<Typed>({});
  const moved = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const failed = useRef(0);
  const saving = useRef<Promise<boolean> | null>(null);
  const now = useRef(a);
  useEffect(() => void (now.current = a), [a]);

  /** What the server has, with what was typed since on top of it. */
  const take = useCallback(
    (k: Open) => {
      const next = { ...k.answers, ...dirty.current };
      const news = [...new Set([...Object.keys(next), ...Object.keys(now.current)])].some(
        (x) => !same(next[x as keyof Typed], now.current[x as keyof Typed])
      );
      rev.current = k.rev;
      setA(next);
      setFiles(k.files);
      return news;
    },
    [setFiles]
  );
  const over = useCallback((s: Sent) => {
    made.current = false;
    dirty.current = {};
    setSent(s);
    setBack(false);
    setNote("");
    setAt("sent");
  }, []);

  /** Sends what has changed, one call at a time. True when the server has everything. */
  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    while (saving.current) await saving.current;
    if (!made.current || (!moved.current && !Object.keys(dirty.current).length)) return true;
    const answers = dirty.current;
    dirty.current = {};
    moved.current = false;
    const work = (async () => {
      const r = await saveAnswers({ rev: rev.current, step: step.current, answers }).catch(
        () => null
      );
      if (r?.ok) {
        failed.current = 0;
        setUnsaved(false);
        if (r.kept && !r.kept.open) return (over(r.kept.sent), true);
        rev.current = r.rev;
        if (r.kept?.open && take(r.kept)) setNote(W.form.elsewhere);
        return true;
      }
      if (r?.why === "gone" || r?.why === "bad") return (setNote(W.errors.gone), false);
      dirty.current = { ...answers, ...dirty.current };
      moved.current = true;
      failed.current += 1;
      if (failed.current > 1) setUnsaved(true);
      return false;
    })();
    saving.current = work;
    const well = await work;
    saving.current = null;
    return well;
  }, [over, take]);
  const soon = useCallback(
    (ms: number) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        if (!(await flush()) && made.current && moved.current)
          soonAgain.current(Math.min(30_000, 2000 * 2 ** Math.min(failed.current, 4)));
      }, ms);
    },
    [flush]
  );
  const soonAgain = useRef(soon);
  useEffect(() => {
    soonAgain.current = soon;
    const online = () => soon(0);
    // a phone that is put away may never come back to this page
    const away = () => document.visibilityState === "hidden" && void flush();
    addEventListener("online", online);
    document.addEventListener("visibilitychange", away);
    return () => {
      removeEventListener("online", online);
      document.removeEventListener("visibilitychange", away);
      clearTimeout(timer.current);
    };
  }, [soon, flush]);
  const wait = unsaved || Object.keys(going).length > 0;
  useEffect(() => {
    if (!wait) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", ask);
    return () => removeEventListener("beforeunload", ask);
  }, [wait]);

  /* ---------- answering ---------- */

  const set = useCallback(
    <K extends keyof Typed>(k: K, v: Typed[K]) => {
      const change: Typed = { [k]: v };
      const was = now.current;
      if (k === "country" && v !== was.country) change.state = "";
      const next = { ...was, ...change };
      if (k === "country" || k === "state")
        change.zone = next.zone = zoneFor(text(next.country), text(next.state)) ?? "";
      now.current = next;
      setA(next);
      setProblems((p) => ({ ...p, [k]: "" }));
      setNote("");
      if (!made.current) return;
      Object.assign(dirty.current, change);
      soon(SOON);
    },
    [soon]
  );
  const found = useCallback(
    (where: At) => missingAt(where, now.current, files).filter(([k]) => !has(k as Kind)),
    [files, has]
  );
  const check = useCallback(
    (k: Key) => {
      const p = found(at).find(([x]) => x === k)?.[1];
      say(k, p ? W.errors[p] : "");
    },
    [found, at, say]
  );

  /* ---------- going from screen to screen ---------- */

  const go = useCallback(
    (to: At) => {
      setBack(false);
      setNote("");
      setAt(to);
      step.current = to;
      if (!made.current) return;
      moved.current = true;
      soon(0);
    },
    [soon]
  );
  /** To a part of it from the last look, and back there when it is done. */
  const mend = useCallback(
    (part: Section, to?: At) => {
      mending.current = part;
      go(to ?? STEPS.find((x) => sectionOf(x) === part) ?? "you");
    },
    [go]
  );
  const turn = useCallback(
    (by: 1 | -1) => {
      const to = STEPS[STEPS.indexOf(at) + by];
      if (mending.current && sectionOf(to) !== mending.current) {
        mending.current = null;
        go("review");
      } else go(to);
    },
    [at, go]
  );
  const onward = useCallback(() => turn(1), [turn]);
  const before = useCallback(() => turn(-1), [turn]);
  /** Continue was pressed: the first thing that is missing, or null. */
  const next = useCallback(async (): Promise<Key | null> => {
    if (busy) return null;
    const bad = found(at);
    setProblems((p) => ({
      ...p,
      ...Object.fromEntries(bad.map(([k, what]) => [k, W.errors[what]])),
    }));
    if (bad.length) return bad[0][0];
    if (!made.current) {
      setBusy(true);
      setNote("");
      const r = await beginApplication({ answers: now.current, website: trap.current }).catch(
        () => null
      );
      setBusy(false);
      if (!r?.ok) return (setNote(whyNot(r?.why ?? "server")), null);
      made.current = true;
      rev.current = r.rev;
    }
    onward();
    return null;
  }, [at, busy, found, onward]);

  /** Everything here is thrown away, on the server too. */
  const fresh = useCallback(async () => {
    setBusy(true);
    const r = await startOver().catch(() => null);
    setBusy(false);
    if (!r?.ok) return setNote(whyNot(r?.why ?? "server"));
    // a new page: nothing of the old one is left in it
    location.replace(location.pathname);
  }, []);
  /** An application that was opened here by its link. */
  const openHere = useCallback(
    (k: Kept) => {
      if (!k.open) return over(k.sent);
      made.current = true;
      dirty.current = {};
      setGuest(k.guest);
      take(k);
      setNote("");
      setBack(false);
      const to = STEPS.includes(k.step as At) ? (k.step as At) : "you";
      step.current = to;
      setAt(to);
    },
    [over, take]
  );
  return {
    ...{ at, a, problems, back, sent, guest, busy, note, unsaved, trap },
    ...{ files, going, takes: own.takes, has },
    ...{ set, say, check, go, mend, onward, before, next, fresh, flush, over, setNote },
    ...{ choose: own.choose, lesson: own.lesson, hold: own.hold, drop: own.drop },
    settled: own.settled,
    opened: openHere,
  };
}
export type Application = ReturnType<typeof useApplication>;
