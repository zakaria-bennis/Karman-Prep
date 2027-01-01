// An outside tutor and one student on their code, checked before anything is changed for them. Server only.
import "server-only";
import { affiliateDeps } from "@/lib/tutor-affiliate/server";
import { resolveAffiliateManagement } from "@/lib/tutor-affiliate/service";
import { mayTeach, tutorWriter, userIdOf, type TutorCaller } from "./access";

const PLAN_OFF = "Your Tutor affiliate plan isn't active.";

/** Why this tutor may not see or act for this student, or null when they may (access.ts, mayTeach). An outside
 *  tutor whose plan has lapsed is told so: the student is still theirs. */
export async function whyNot(caller: TutorCaller, clerkId: string): Promise<string | null> {
  if (await mayTeach(caller, clerkId)) return null;
  const theirs =
    caller.kind === "affiliate" &&
    (
      await resolveAffiliateManagement(affiliateDeps, {
        actorClerkId: caller.clerkId,
        studentClerkId: clerkId,
      })
    ).allowed;
  return theirs ? PLAN_OFF : "This student isn't one of yours.";
}

/** The tutor and their student, or why not: not on their code, or the plan has lapsed. */
export async function codeStudent(
  clerkId: string
): Promise<{ caller: TutorCaller; studentUserId: string } | string> {
  const caller = await tutorWriter();
  if (typeof caller === "string") return caller;
  const rights = await resolveAffiliateManagement(affiliateDeps, {
    actorClerkId: caller.clerkId,
    studentClerkId: clerkId,
  });
  if (caller.kind !== "affiliate" || !rights.allowed) return "This student isn't on your code.";
  if (!rights.capabilities.has("assign")) return PLAN_OFF;
  const studentUserId = await userIdOf(clerkId);
  return studentUserId ? { caller, studentUserId } : "That student wasn't found.";
}
