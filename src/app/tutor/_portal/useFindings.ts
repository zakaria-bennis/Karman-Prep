"use client";

// Findings read after the page is up (/api/tutor/findings), kept for the visit: coming back to a page
// shows what was read last at once, and reads again when it is a few minutes old.
import { useEffect, useState } from "react";
import type { FindingsReply } from "@/app/api/tutor/findings/route";

/** The most students one read takes (the route). */
export const FINDINGS_MAX = 12;
const FRESH_MS = 3 * 60_000;
const kept = new Map<string, { at: number; value: FindingsReply["students"][string] }>();
const keptClasses = new Map<string, { at: number; value: FindingsReply["classes"][string] }>();

export interface Found extends FindingsReply {
  /** Everything asked for is here (or could not be read). */
  ready: boolean;
}

export function useFindings(students: readonly string[], classes: readonly string[]): Found {
  const [, redraw] = useState(0);
  const [failed, setFailed] = useState(false);
  const key = `${students.join(",")}|${classes.join(",")}`;
  useEffect(() => {
    const [s, c] = key.split("|").map((x) => x.split(",").filter(Boolean));
    const old = (k: { at: number } | undefined) => !k || Date.now() - k.at > FRESH_MS;
    const ask = s.filter((id) => old(kept.get(id)));
    const askClasses = c.filter((id) => old(keptClasses.get(id)));
    if (ask.length + askClasses.length === 0) return;
    const stop = new AbortController();
    const q = new URLSearchParams();
    if (ask.length) q.set("students", ask.join(","));
    if (askClasses.length) q.set("classes", askClasses.join(","));
    fetch(`/api/tutor/findings?${q}`, { signal: stop.signal })
      .then((r) => (r.ok ? (r.json() as Promise<FindingsReply>) : Promise.reject(r.status)))
      .then((r) => {
        const at = Date.now();
        // one that could not be read is asked for again next time
        for (const [id, value] of Object.entries(r.students))
          kept.set(id, { at: value ? at : 0, value });
        for (const [id, value] of Object.entries(r.classes))
          keptClasses.set(id, { at: value ? at : 0, value });
        setFailed(false);
        redraw((n) => n + 1);
      })
      .catch(() => {
        // what it adds (skills to teach, homework to suggest) is left out; the rest of the page stands
        if (!stop.signal.aborted) setFailed(true);
      });
    return () => stop.abort();
  }, [key]);
  const pick = <T>(ids: readonly string[], from: Map<string, { value: T }>) =>
    Object.fromEntries(ids.flatMap((id) => (from.has(id) ? [[id, from.get(id)!.value]] : [])));
  return {
    students: pick(students, kept),
    classes: pick(classes, keptClasses),
    ready:
      failed ||
      (students.every((id) => kept.has(id)) && classes.every((id) => keptClasses.has(id))),
  };
}
