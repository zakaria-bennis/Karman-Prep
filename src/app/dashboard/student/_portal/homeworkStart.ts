// What Start plays for a piece of the day's work.
import { skill72 } from "@/lib/skills/ids72";
import { homeworkScope } from "@/lib/play/mistake-homework";
import { trialNames, trialScopeOf } from "@/lib/play/trial-name";
import type { Work } from "./homeworkData";
import { demoOf } from "./play/requestOf";
import type { PlayRequest } from "./play/usePlay";

/** The Daily 10, among the ids of the work being played. */
export const DAILY = "daily";

/** What Start plays for a piece of work: the plan's trial, set or review, or a review set or mistake set
 *  the tutor sent.
 *  Null for what is not played over the page (a lesson, cards, an exam) and, but for a trial's placard, on
 *  the design page. */
export function startOf(piece: Work, real: boolean): PlayRequest | null {
  const task = piece.task;
  if (task?.type === "trial") {
    const scope = trialScopeOf(task.skills ?? [task.skillId]);
    return real ? { kind: "trial", scope } : demoOf("trial", trialNames(scope));
  }
  if (!real) return null;
  const skill = task && skill72(task.skillId);
  if (task?.type === "review") return { kind: "review", skillId: skill?.id };
  if (task?.type === "set" && skill)
    return { kind: "set", skillId: skill.id, skill: skill.name, aim: task.aim };
  if (piece.mistakes) return { kind: "review", homeworkId: piece.mistakes.id };
  return piece.review ? { kind: "review", setId: piece.review } : null;
}

/** The name the account keeps an activity by (src/lib/portal/begun.ts), so a row and what was played are
 *  known as one; null for what it does not keep, and for one exam's mistakes, which are not the day's review. */
export function keyOf(request: PlayRequest | null): string | null {
  if (request?.kind === "daily") return "daily";
  if (request?.kind === "set") return `set:${request.skillId}`;
  if (request?.kind === "review" && request.homeworkId) return homeworkScope(request.homeworkId);
  if (request?.kind === "review" && !request.setId && !request.exam)
    return `review:${request.skillId ?? "log"}`;
  return null;
}
