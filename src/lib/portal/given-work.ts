// Who sets a student's work, for the portal's menu (PortalData.givenWork, outsideTutor; plans.ts, menuOf).
import type { StudentContext } from "@/lib/student/context";
import type { RealHomework } from "./homework";
import { portalPlanOf } from "./plan";

/** An outside tutor's student with a study plan of their own has the tutor's work on Today already, so
 *  their menu stays as it is. A tutor who is gone leaves Homework until what they set is done. */
export function givenBy(
  ctx: Pick<StudentContext, "inSchool" | "onRoster" | "onCode" | "ownPlan" | "plan">,
  homework: (Pick<RealHomework, "work"> & Partial<Pick<RealHomework, "classes">>) | null,
  nowMs = Date.now()
): { givenWork: boolean; outsideTutor?: { due: boolean } } {
  const givenWork = ctx.inSchool || ctx.onRoster === true;
  // a week after its day a missed piece is closed, and nothing more can be done about it
  const due =
    !!homework?.work.some((w) => !w.task && (w.state === "todo" || w.state === "missing")) ||
    // a session today is something to do, too: its way in is on Homework, and the Library says nothing of it
    !!homework?.classes?.some((c) => c.minutes && c.from === 0 && (c.ends ?? c.at) > nowMs);
  const outside =
    !givenWork && !ctx.ownPlan && portalPlanOf(ctx.plan.id) === "practice" && (ctx.onCode || due);
  return { givenWork, ...(outside ? { outsideTutor: { due } } : {}) };
}
