// What the player can be showing (PlayLayer.tsx), and the small questions it asks of an opened activity.
import { failedToReach, isOnline } from "@/lib/connection/online";
import { actionBeginTrial } from "@/app/learn/play-actions";
import { actionResumeRun } from "@/app/learn/quiz-run-actions";
import type { RunView } from "@/lib/assembler/run-types";
import { SET_SIZE } from "@/lib/play/mastery";
import { halfAnswered } from "@/lib/student/time-trial";
import type { EndView } from "./end-view";
import type { Opened } from "./openActivity";
import type { PlacardOf } from "./Placard";
import type { Reopen } from "./resume";
import type { PlayRequest } from "./usePlay";

/** A request that never reached the server: the sentence depends on whether there is a connection. */
export function unreached(): Phase {
  return { at: "error", text: failedToReach(), net: !isOnline() };
}

export type Phase =
  | { at: "opening" }
  // `net`: the connection was gone when it failed, so it opens again by itself once it is back
  // `again`: what Try again does, when it is not opening the activity again
  | {
      at: "error";
      text: string;
      limit?: boolean;
      done?: boolean;
      net?: boolean;
      again?: () => void;
    }
  | { at: "playing"; opened: Opened }
  | { at: "ending"; opened: Opened; end: EndView }
  | { at: "ended"; end: EndView };

/** Asks for a run again (its finish still being saved); null when the ask fails. */
export const askRun = (runId: string) => async (): Promise<RunView | null> => {
  const r = await actionResumeRun({ runId });
  return r.ok ? r.value : null;
};

/** A time trial whose clock is running already. Anything else half done waits for its placard's Start, so
 *  the placard never leaves by itself as the student reaches for it. */
export const underway = (view: RunView) => !!view.trial && !view.trial.waiting;
export const waitingTrial = (o: Opened) => o.kind === "run" && !!o.view.trial?.waiting;

/** A skill set shorter than a full one (a Free plan's last questions) that is not begun: its placard says that it
 *  can't raise the level (founder, 2026-12-29). Null for anything else. */
export function shortSet(request: PlayRequest, opened: Opened): PlacardOf | null {
  if (request.kind !== "set" || opened.kind !== "run") return null;
  const { total, answered } = opened.view;
  return total > 0 && total < SET_SIZE && answered === 0
    ? { kind: "short", name: request.skill, questions: total }
    : null;
}

/** Whether an ending is a finished task: a time trial needs half its questions answered. */
export const countsAsDone = (end: EndView) =>
  end.activity !== "trial" || halfAnswered(end.answered ?? end.total, end.total);

/** Tells the server the round has begun, asked twice. Should neither get through, the round still counts:
 *  its time comes with its answers. */
export async function beginOnServer(runId: string) {
  for (let tries = 0; tries < 2; tries++) {
    const r = await actionBeginTrial({ runId }).catch(() => null);
    if (r?.ok) return;
  }
}

/** How the activity on screen would reopen after a reload (resume.ts); null when it is not kept. */
export function reopenOf(request: PlayRequest, opened: Opened): Reopen | null {
  if (opened.kind === "run") return { kind: "run", runId: opened.view.id, seed: opened.seed };
  if (opened.kind === "challenge") return { kind: "challenge" };
  return request.kind === "strategy" && opened.kind === "local" && opened.key
    ? { kind: "local", key: opened.key }
    : null;
}
