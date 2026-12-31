// Students no homework is set for: their Cohort or Private hours are paused or refunded, or their class is over.
// Server only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { closedClassSeats } from "@/lib/plans/class-seat";
import { createAdminClient } from "@/lib/supabase/server";
import { chunks } from "./paged";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** Private hours were bought and every one of those purchases is off: refunded, or paused. */
async function closedPrivate(clerkIds: readonly string[]): Promise<Set<string>> {
  const open = new Map<string, boolean>();
  for (const ids of chunks(clerkIds)) {
    const { data, error } = await db()
      .from("plan_grants")
      .select("user_id, revoked_at")
      .in("user_id", ids)
      .in("plan_id", ["private-10", "private-20"])
      .eq("source", "purchase")
      .limit(1000);
    if (error) throw new Error(`Private hours could not be read: ${error.message}`);
    for (const g of (data ?? []) as { user_id: string; revoked_at: string | null }[])
      open.set(g.user_id, open.get(g.user_id) || g.revoked_at === null);
  }
  return new Set([...open].flatMap(([id, on]) => (on ? [] : [id])));
}

/** Of a Karman tutor's students, by Clerk id, the ones no homework is set for. `over`: their class has ended.
 *  Throws when it cannot be read: someone refunded is never given homework on a guess. */
export async function homeworkOff(
  students: readonly { clerkId: string; track: "private" | "cohort"; over?: boolean }[]
): Promise<Set<string>> {
  const of = (track: string) => students.filter((s) => s.track === track).map((s) => s.clerkId);
  const [cohort, own] = await Promise.all([
    closedClassSeats(of("cohort")),
    closedPrivate(of("private")),
  ]);
  return new Set([...cohort, ...own, ...students.filter((s) => s.over).map((s) => s.clerkId)]);
}

/** The same as the portal opens. One that cannot be read leaves nobody out: the page still opens, and nobody is given
 *  homework without this being read again (homework-offers.ts). */
export async function offNow(
  people: readonly { id: string; clerk_id: string }[],
  /** users.id to their class's. */
  cohortOf: ReadonlyMap<string, string>,
  cohorts: readonly { id: string; status: string }[]
): Promise<Set<string>> {
  const over = new Set(cohorts.filter((c) => c.status === "completed").map((c) => c.id));
  return homeworkOff(
    people.map((p) => {
      const cohort = cohortOf.get(p.id);
      return {
        clerkId: p.clerk_id,
        track: cohort ? ("cohort" as const) : ("private" as const),
        over: !!cohort && over.has(cohort),
      };
    })
  ).catch((e: unknown) => {
    console.error("[tutor portal] who is paused could not be read:", e);
    return new Set<string>();
  });
}
