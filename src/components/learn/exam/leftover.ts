// Answers of a module that ended while this device had no connection, or no battery: they are still here when
// the exam is opened again, and Karman takes those given in time (lib/exams/keep-late.ts). Sent before
// anything is shown, for they can change which Module 2 comes next.
import { keptOnDevice, forgetOnDevice } from "@/lib/quiz/kept-on-device";
import type { SittingView } from "@/lib/exams/service";
import { MODULE_ORDER } from "@/lib/exams/plan";
import { sendSaved } from "./send-submit";

/** The modules before the one the exam is in, with answers this device never got in. */
export function leftoverOf(view: SittingView | null): { module: string; attemptKey: string }[] {
  if (!view || view.stage === "done" || typeof window === "undefined") return [];
  const now = view.stage === "module" ? MODULE_ORDER.indexOf(view.module.key) : 2;
  return MODULE_ORDER.slice(0, now)
    .map((module) => ({ module, attemptKey: `${view.sittingId}:${module}` }))
    .filter(({ attemptKey }) => Object.keys(keptOnDevice(attemptKey)).length > 0);
}

/** Sends them. What did not get through stays on the device, for the next time the exam is opened. */
export async function sendLeftover(view: SittingView): Promise<void> {
  for (const { module, attemptKey } of leftoverOf(view)) {
    const answers = Object.entries(keptOnDevice(attemptKey)).map(([questionId, a]) => ({
      questionId,
      answer: a.answer,
      answeredAt: a.at,
      seconds: 0,
      changes: 1,
      flagged: false,
    }));
    const heard = await sendSaved({ sittingId: view.sittingId, module, answers }).catch(() => null);
    if (heard) forgetOnDevice(attemptKey);
  }
}
