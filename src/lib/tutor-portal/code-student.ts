// An outside tutor and one student on their code, checked before anything is changed for them. Server only.
import "server-only";
import { affiliateDeps } from "@/lib/tutor-affiliate/server";
import { resolveAffiliateManagement } from "@/lib/tutor-affiliate/service";
import { tutorWriter, userIdOf, type TutorCaller } from "./access";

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
  if (!rights.capabilities.has("assign")) return "Your tutor plan isn't active.";
  const studentUserId = await userIdOf(clerkId);
  return studentUserId ? { caller, studentUserId } : "That student wasn't found.";
}
