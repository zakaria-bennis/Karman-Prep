"use client";
// Asking for a new question like the one missed (src/lib/remix), and waiting for it. Writing one takes a
// minute or two, so the wait belongs to the page and not to the button: the student goes on to the next
// question, or to another page of the portal, and finds it ready where they asked.
import { useCallback, useSyncExternalStore } from "react";
import type { RemixReply } from "@/lib/remix/settings";

export type RemixState =
  | { at: "idle"; again?: boolean }
  | { at: "asking" }
  | { at: "writing" }
  | { at: "ready"; remixId: string }
  | { at: "limit" }
  | { at: "error" };

const IDLE: RemixState = { at: "idle" };
/** Asked again this often while an earlier press is still being written (another tab, or a reload). */
const AGAIN_MS = 6_000;
const GIVE_UP_MS = 6 * 60_000;
/** An answer this quick means it was there already: it opens at once instead of asking for a second press. */
export const AT_ONCE_MS = 1_500;

const states = new Map<string, RemixState>();
const listeners = new Set<() => void>();
function set(questionId: string, state: RemixState) {
  states.set(questionId, state);
  listeners.forEach((l) => l());
}
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function post(runId: string, questionId: string): Promise<RemixReply> {
  try {
    const res = await fetch("/api/play/remix", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ runId, questionId }),
    });
    // blank lines come first while it is being written (the route), then the answer
    return JSON.parse((await res.text()).trim()) as RemixReply;
  } catch {
    return { state: "error" };
  }
}

/** Asks for one. `open` is called instead of showing "ready" when it was there already. */
export async function askRemix(
  runId: string,
  questionId: string,
  open: (remixId: string) => void
): Promise<void> {
  const now = states.get(questionId)?.at;
  if (now === "asking" || now === "writing") return;
  const began = Date.now();
  set(questionId, { at: "asking" });
  const slow = setTimeout(() => {
    if (states.get(questionId)?.at === "asking") set(questionId, { at: "writing" });
  }, AT_ONCE_MS);
  let reply = await post(runId, questionId);
  while (reply.state === "making" && Date.now() - began < GIVE_UP_MS) {
    set(questionId, { at: "writing" });
    await pause(AGAIN_MS);
    reply = await post(runId, questionId);
  }
  clearTimeout(slow);
  if (reply.state === "ready") {
    set(questionId, { at: "ready", remixId: reply.remixId });
    if (Date.now() - began < AT_ONCE_MS) open(reply.remixId);
  } else set(questionId, { at: reply.state === "limit" ? "limit" : "error" });
}

/** The remix was answered: the next press asks for another. */
export function remixDone(remixId: string) {
  for (const [questionId, s] of states)
    if (s.at === "ready" && s.remixId === remixId) set(questionId, { at: "idle", again: true });
}

/** It was ready but would not open: the button says so and asks again. */
export const remixFailed = (questionId: string) => set(questionId, { at: "error" });

export function useRemix(questionId: string): RemixState {
  const subscribe = useCallback((l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return useSyncExternalStore(
    subscribe,
    () => states.get(questionId) ?? IDLE,
    () => IDLE
  );
}

/** For tests. */
export const forgetRemixes = () => states.clear();
