"use client";
// Start on a time trial's placard: its clock starts here at once, and on the server beside it.
import { useLayoutEffect, type Dispatch, type SetStateAction } from "react";
import { actionBeginTrial } from "@/app/learn/play-actions";
import { reopenRun, type Opened } from "./openActivity";
import { waitingTrial, type Phase } from "./playPhase";
import type { PlayRequest } from "./usePlay";

/** The server's start is this much before the press of Start: it was begun on another page or device. */
const BEGUN_BEFORE_MS = 5_000;

/** Tells the server the round has begun, asked twice. Should neither get through, the round still counts:
 *  its time comes with its answers. Refused for the plan (Pro ended while the placard stood there), it is said at
 *  once: the student worked on, and nothing of it could be kept (blind test, 2027-01-01). A round that was running already, on another device, comes back as it
 *  stands there: this one showed it empty, with a clock full again (blind test, 2027-01-01). */
async function beginOnServer(
  opened: Extract<Opened, { kind: "run" }>,
  startedAt: string,
  request: PlayRequest
): Promise<Phase | null> {
  for (let tries = 0; tries < 2; tries++) {
    const r = await actionBeginTrial({ runId: opened.view.id }).catch(() => null);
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
  useLayoutEffect(() => {
    if (!begun || phase.at !== "playing" || phase.opened.kind !== "run") return;
    const { opened } = phase;
    if (!waitingTrial(opened)) return;
    const { waiting: _, ...trial } = opened.view.trial!;
    const startedAt = new Date(Date.now() + opened.offset).toISOString();
    setPhase({ at: "playing", opened: { ...opened, view: { ...opened.view, trial, startedAt } } });
    void beginOnServer(opened, startedAt, request).then((next) => {
      if (next) setPhase((p) => (p.at === "playing" && p.opened.kind === "run" ? next : p));
    });
  }, [begun, phase, request, setPhase]);
}
