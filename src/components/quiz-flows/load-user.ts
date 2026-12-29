/* Server only. The signed-in student for a quiz-flow page, from the student portal's context. */
import { loadStudentContext } from "@/lib/student/context";
import type { ShellUser } from "./types";

export async function loadFlowUser(
  /** Called the moment the student is known, before their account is read: a page starts its own reads. */
  onKnown?: (clerkId: string) => void
): Promise<{ clerkId: string; user: ShellUser }> {
  const ctx = await loadStudentContext(onKnown);
  return {
    clerkId: ctx.clerkId,
    // the new frame (StageFrame) has no tabs and no account menu, so nav and menu stay empty
    user: {
      name: ctx.firstName,
      email: ctx.email,
      free: ctx.plan.id === "free" && !ctx.hadPlan,
    },
  };
}
