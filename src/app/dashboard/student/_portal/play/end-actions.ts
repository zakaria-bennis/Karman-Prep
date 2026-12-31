import { skill72 } from "@/lib/skills/ids72";
import { isPractice } from "../classPractice";
import type { EndActions } from "./end-view";
import type { PlayRequest } from "./usePlay";

/** Which of the ending's buttons an activity has, and what each does. */
export function endActions(
  request: PlayRequest,
  can: Omit<EndActions, "done" | "review" | "practice"> & {
    done(): void;
    again(): void;
    review(): void;
    practice(skillId: string, skill: string): void;
  }
): EndActions {
  // a practice in class is done once, with the class: it leads nowhere else
  if (request.kind === "review" && isPractice(request.classWork)) return { done: can.done };
  const skill =
    request.kind === "set" || request.kind === "strategy"
      ? { id: request.skillId, name: request.skill }
      : request.kind === "review" && request.skillId
        ? { id: request.skillId, name: skill72(request.skillId)?.name ?? "" }
        : null;
  const again = ["set", "endless", "trial", "review"].includes(request.kind)
    ? can.again
    : undefined;
  const review = ["set", "domain", "daily", "endless", "trial", "challenge"].includes(request.kind)
    ? can.review
    : undefined;
  return {
    done: can.done,
    again,
    review,
    lesson: can.lesson,
    next: can.next,
    nextSkill: can.nextSkill,
    practice:
      skill && (request.kind === "strategy" || request.kind === "review")
        ? () => can.practice(skill.id, skill.name)
        : undefined,
  };
}
