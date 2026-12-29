"use client";

// A tutor's connections: as last seen at once, then as they are now. Asked again when the tutor comes back to
// the page, since what mends one (a Zoom setting) is done in another tab.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Connection } from "@/lib/tutor-connections/health";
import type { TutorData } from "@/lib/tutor-portal/types";
import { actionCheckConnections } from "./connection-actions";
import { useTutor } from "./tutorData";

/** The newest answer, kept while the portal is open: Today and Account show the same. */
const newest = new WeakMap<TutorData, Connection[]>();
/** One question at a time, whoever on the page asks. */
let asking: Promise<void> | null = null;
const ask = (data: TutorData, again: boolean) =>
  (asking ??= actionCheckConnections({ again })
    .then(
      (r) => void (r.ok && newest.set(data, r.value)),
      () => undefined
    )
    .finally(() => (asking = null)));

export function useConnections(): {
  all: Connection[];
  checking: boolean;
  /** Asks again now. */
  check: () => void;
} {
  const data = useTutor();
  const [, redraw] = useState(0);
  const [checking, setChecking] = useState(false);
  const known = !!data.connections;
  const here = useRef(false);
  const look = useCallback(
    async (again: boolean) => {
      setChecking(true);
      await ask(data, again);
      if (!here.current) return;
      setChecking(false);
      redraw((n) => n + 1);
    },
    [data]
  );
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);
  useEffect(() => {
    if (!known) return;
    void look(false);
    const back = () => {
      if (document.visibilityState === "visible") void look(true);
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [known, look]);
  const check = useCallback(() => void look(true), [look]);
  return {
    all: newest.get(data) ?? data.connections ?? [],
    checking,
    check,
  };
}

/** "just now", "12 minutes ago", "3 hours ago", "2 days ago". */
export function seen(iso: string, now = Date.now()): string {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  const of = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"} ago`;
  if (min < 2) return "just now";
  if (min < 60) return of(min, "minute");
  if (min < 48 * 60) return of(Math.round(min / 60), "hour");
  return of(Math.round(min / 1440), "day");
}
