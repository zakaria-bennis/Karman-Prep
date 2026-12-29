import "server-only";
import { assertAnswerPace, assertStartPace } from "@/lib/assembler/pace-guard";
import { safeAuth } from "@/lib/auth/dev-auth";
import { timedStep } from "@/lib/perf/start-timing";
import { fetchUserRole } from "@/lib/supabase/queries/admin";

/** What may still refuse the student (their role, their pace), asked beside the caller's own reads. It is
 *  waited for before anything is written or shown. */
export type Allowed = Promise<unknown>;

/** The speed limits a request is held to (pace-guard.ts). */
const PACE = { start: assertStartPace, answer: assertAnswerPace, none: () => undefined } as const;

/** Who is asking, and whether they may: the role and the pace check are read beside the caller's own
 *  reads, not before them (speed round, 2026-12-27). The caller waits for `allowed` before it writes or
 *  shows anything; someone who is not a student is refused as such whatever their pace. */
export async function starting(
  pace: keyof typeof PACE = "start"
): Promise<{ id: string; allowed: Allowed }> {
  const { userId } = await timedStep("auth", () => safeAuth());
  if (!userId) throw new Error("Student access required");
  const check = async () => {
    const [role, held] = await Promise.allSettled([fetchUserRole(userId), PACE[pace](userId)]);
    if (role.status === "rejected") throw role.reason;
    if (!["student", "admin"].includes(role.value ?? ""))
      throw new Error("Student access required");
    if (held.status === "rejected") throw held.reason;
  };
  const allowed = check();
  allowed.catch(() => undefined);
  return { id: userId, allowed };
}

/** The signed-in student's Clerk id; an admin may play too. Anyone else is refused. */
export async function studentId(): Promise<string> {
  const { id, allowed } = await starting("none");
  await allowed;
  return id;
}
