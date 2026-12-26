"use client";
// The level check, ready before it is pressed (founder, 2026-12-22: "the placement exam is preloaded and
// ready to go, and they never experience loading menus"). As soon as a new student is signed in, its
// questions are drawn on the server and its page is fetched whole, so the press opens the first question.
// It is untimed until then: each section's clock begins on the student's screen.
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { actionDiagnosticBegun, actionStartDiagnostic } from "@/app/learn/quiz-run-actions";
import type { RunView } from "@/lib/assembler/run-types";
import { LEVEL_CHECK as ROUTE } from "@/lib/student/quiz-routes";

export const LEVEL_CHECK = ROUTE.path;

const KEY = "karman:level-check:begun";
/** The student pressed Start on this run, here or on the screen before it: its page then opens on the
 *  questions, and a reload goes back to them. */
export function markBegun(runId: string) {
  try {
    localStorage.setItem(KEY, runId);
  } catch {
    // storage refused: the page asks for one more press
  }
}
export function wasBegun(runId: string): boolean {
  try {
    return localStorage.getItem(KEY) === runId;
  } catch {
    return false;
  }
}

/** Makes it ready while `active`, after `first` (what the new account needs before it). `go` opens it: at
 *  once when it is ready, else the moment it is, with `busy` true meanwhile. */
export function useLevelCheckAhead(active: boolean, first?: () => Promise<unknown>) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const ready = useRef<Promise<RunView | null> | null>(null);
  const before = useRef(first);
  before.current = first;
  const prepare = useCallback(() => {
    ready.current ??= (async () => {
      await before.current?.().catch(() => undefined);
      const r = await actionStartDiagnostic({ ahead: true }).catch(() => null);
      if (!r?.ok) return null;
      router.prefetch(LEVEL_CHECK, { kind: "full" });
      return r.value;
    })();
    return ready.current;
  }, [router]);
  useEffect(() => {
    if (active) void prepare();
  }, [active, prepare]);
  const go = useCallback(async () => {
    setBusy(true);
    const run = await prepare();
    // not made (a parent's account, no connection): its own page says what it is
    if (!run) return window.location.assign(LEVEL_CHECK);
    if (!run.completedAt) {
      markBegun(run.id);
      void actionDiagnosticBegun().catch(() => undefined);
    }
    router.push(LEVEL_CHECK);
  }, [prepare, router]);
  return { go, busy };
}
