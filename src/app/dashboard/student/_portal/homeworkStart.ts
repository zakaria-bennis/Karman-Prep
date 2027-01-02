// What Start plays for a piece of the day's work.
import { skill72 } from "@/lib/skills/ids72";
import { classScope } from "@/lib/play/class-scope";
import { homeworkScope } from "@/lib/play/mistake-homework";
import { trialNames, trialScopeOf } from "@/lib/play/trial-name";
import type { PortalData } from "@/lib/portal/data";
import { nextMeeting } from "@/lib/school/meeting-times";
import type { Work } from "./homeworkData";
import { demoOf } from "./play/requestOf";
import type { PlayRequest } from "./play/usePlay";

/** The Daily 10, among the ids of the work being played. */
export const DAILY = "daily";

/** What Start plays for a piece of work: the plan's trial, set or review, or a review set or mistake set
 *  the tutor sent, a Domain quiz or a section's time trial they set.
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
  if (piece.classWork)
    return { kind: "review", classWork: piece.classWork.id, skillId: piece.classWork.skillId };
  if (piece.opens?.kind === "domain")
    return { kind: "domain", domainId: piece.opens.domainId, name: piece.opens.name };
  if (piece.opens?.kind === "set")
    return { kind: "set", skillId: piece.opens.skillId, skill: piece.opens.name };
  if (piece.opens)
    return { kind: "trial", scope: { kind: "section", section: piece.opens.section } };
  if (piece.mistakes) return { kind: "review", homeworkId: piece.mistakes.id };
  if (piece.review) return { kind: "review", setId: piece.review };
  // a skill a tutor or school set is its set: its link led to the skill's page, whose big button is the lesson
  // (found 2027-01-01: the lesson was done, and the homework was not)
  const set = piece.state !== "done" && skill72(piece.href?.match(/[?&]skill=([^&#]+)/)?.[1] ?? "");
  return set ? { kind: "set", skillId: set.id, skill: set.name } : null;
}

/** Whether work a school teacher set is still to do, or the class is on Zoom now. Both come before anything
 *  the portal opens by itself. */
export const schoolWaits = (data: Pick<PortalData, "homework" | "meetings"> | null): boolean =>
  !!data?.homework?.work.some(
    (w) => w.className && (w.state === "todo" || w.state === "missing")
  ) || !!data?.meetings?.some((m) => nextMeeting(m.meeting, Date.now()).on);

/** More after homework that is given once: a set of the student's own. Null when the same can go again. */
export function moreAfter(request: PlayRequest): PlayRequest | null {
  if (request.kind !== "review") return null;
  if (request.homeworkId) return { kind: "review" };
  if (!request.classWork) return null;
  const skill = skill72(request.skillId ?? "");
  return skill ? { kind: "set", skillId: skill.id, skill: skill.name } : { kind: "daily" };
}

/** The name the account keeps an activity by (src/lib/portal/begun.ts), so a row and what was played are
 *  known as one; null for what it does not keep, and for one exam's mistakes, which are not the day's review. */
export function keyOf(request: PlayRequest | null): string | null {
  if (request?.kind === "daily") return "daily";
  if (request?.kind === "set") return `set:${request.skillId}`;
  if (request?.kind === "domain") return `domain:${request.domainId}`;
  if (request?.kind === "review" && request.classWork) return classScope(request.classWork);
  if (request?.kind === "review" && request.homeworkId) return homeworkScope(request.homeworkId);
  if (request?.kind === "review" && !request.setId && !request.exam)
    return `review:${request.skillId ?? "log"}`;
  return null;
}
