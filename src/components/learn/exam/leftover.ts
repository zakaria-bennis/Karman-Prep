// Answers of a module that ended while this device had no connection, or no battery: they are still here when
// the exam is opened again, and Karman takes those given in time (lib/exams/keep-late.ts). Sent before
// anything is shown, for they can change which Module 2 comes next.
import { keptOnDevice, forgetOnDevice } from "@/lib/quiz/kept-on-device";
import type { SittingView } from "@/lib/exams/service";
import { MODULE_INFO, MODULE_ORDER, type ModuleKey } from "@/lib/exams/plan";
import { sendSaved } from "./send-submit";

/** The modules before the one the exam is in, with answers this device never got in. Of an exam that has its
 *  result, all: for a few minutes they still count (lib/exams/keep-late.ts). */
export function leftoverOf(view: SittingView | null): { module: ModuleKey; attemptKey: string }[] {
  if (!view || typeof window === "undefined") return [];
  const now =
    view.stage === "module" ? MODULE_ORDER.indexOf(view.module.key) : view.stage === "done" ? 4 : 2;
  return MODULE_ORDER.slice(0, now)
    .map((module) => ({ module, attemptKey: `${view.sittingId}:${module}` }))
    .filter(({ attemptKey }) => Object.keys(keptOnDevice(attemptKey)).length > 0);
}

/** Sends them. What did not get through stays on the device, for the next time the exam is opened. Answers with how
 *  many came after their module was handed in elsewhere, and which module that was: they do not count. */
export async function sendLeftover(
  view: SittingView
): Promise<{ title: string; lost: number } | null> {
  let late = { title: "", lost: 0 };
  for (const { module, attemptKey } of leftoverOf(view)) {
    const answers = Object.entries(keptOnDevice(attemptKey)).map(([questionId, a]) => ({
      questionId,
      answer: a.answer,
      answeredAt: a.at,
      seconds: 0,
      changes: 1,
      flagged: false,
      earlier: a.earlier?.map((e) => ({ answer: e.answer, answeredAt: e.at })),
    }));
    const ended = Date.parse(view.ended?.[module] ?? "");
    const lost = answers.filter((a) => a.answeredAt && Date.parse(a.answeredAt) > ended).length;
    const { section, number } = MODULE_INFO[module];
    const title = `Section ${section === "reading" ? 1 : 2}, Module ${number}`;
    if (lost) late = { title, lost: lost + late.lost };
    const heard = await sendSaved({ sittingId: view.sittingId, module, answers }).catch(() => null);
    if (heard) forgetOnDevice(attemptKey);
  }
  return late.lost ? late : null;
}
