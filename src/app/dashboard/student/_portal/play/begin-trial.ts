"use client";
// Start on a time trial's placard: its clock starts here at once, and on the server beside it.
import { useLayoutEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { actionBeginTrial } from "@/app/learn/play-actions";
import { reopenRun, type Opened } from "./openActivity";
import { waitingTrial, type Phase } from "./playPhase";
import type { PlayRequest } from "./usePlay";

/** The server's start is this much before the press of Start: it was begun on another page or device. */
const BEGUN_BEFORE_MS = 5_000;
/** Not heard: told again after this, or as soon as the connection is back. */
const AGAIN_MS = 3_000;
/** Heard and not taken, with no reason the student could do something about: told this many times. */
const REFUSALS = 3;

const again = () =>
  new Promise<void>((go) => {
    const on = () => {
      clearTimeout(timer);
      window.removeEventListener("online", on);
      go();
    };
    const timer = setTimeout(on, AGAIN_MS);
    window.addEventListener("online", on);
  });

/** Tells the server the round has begun, till it hears: Karman keeps no answer of a round it takes for not begun, and
 *  one started on a dead line was closed with every answer in it (blind test, 2027-01-02). Refused for the plan (Pro ended while the placard stood there), it is said at
 *  once: the student worked on, and nothing of it could be kept (blind test, 2027-01-01). A round that was running already, on another device, comes back as it
 *  stands there: this one showed it empty, with a clock full again (blind test, 2027-01-01). */
async function beginOnServer(
  opened: Extract<Opened, { kind: "run" }>,
  startedAt: string,
  request: PlayRequest,
  up: () => boolean
): Promise<Phase | null> {
  const pressed = Date.now();
  for (let refused = 0; up() && refused < REFUSALS; await again()) {
    const ago = Date.now() - pressed;
    // heard late, its clock still began at the press
    const late = ago > BEGUN_BEFORE_MS ? { ago } : {};
    const r = await actionBeginTrial({ runId: opened.view.id, ...late }).catch(() => null);
    if (r && !r.ok) refused++;
    if (r && !r.ok && r.limit) return { at: "error", text: r.error, limit: true };
    if (!r?.ok) continue;
    if (Date.parse(r.value.startedAt) > Date.parse(startedAt) - BEGUN_BEFORE_MS) return null;
    const there = await reopenRun(opened, request).catch(() => null);
    return there && "kind" in there && there.kind === "run" && there.view.id === opened.view.id
      ? { at: "playing", opened: there }
      : null;
  }
  return null;
}

export function useBeginTrial(
  begun: boolean,
  phase: Phase,
  request: PlayRequest,
  setPhase: Dispatch<SetStateAction<Phase>>
) {
  const up = useRef(false);
  useLayoutEffect(() => {
    up.current = true;
    return () => void (up.current = false);
  }, []);
  useLayoutEffect(() => {
    if (!begun || phase.at !== "playing" || phase.opened.kind !== "run") return;
    const { opened } = phase;
    if (!waitingTrial(opened)) return;
    const { waiting: _, ...trial } = opened.view.trial!;
    const startedAt = new Date(Date.now() + opened.offset).toISOString();
    setPhase({ at: "playing", opened: { ...opened, view: { ...opened.view, trial, startedAt } } });
    void beginOnServer(opened, startedAt, request, () => up.current).then((next) => {
      if (next) setPhase((p) => (p.at === "playing" && p.opened.kind === "run" ? next : p));
    });
  }, [begun, phase, request, setPhase]);
}
