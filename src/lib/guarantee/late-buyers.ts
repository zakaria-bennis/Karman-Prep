import "server-only";
/*
 * Which of these students bought their Cohort after its first class, for the lists and the emails that would speak of
 * the guarantee. Asked in bulk first, since almost nobody did; the few who may have are read in full, so this never
 * disagrees with their own page.
 */
import type { UntypedAdmin } from "@/lib/school/db";
import { readGuarantee } from "./claim-store";

async function rows<T>(
  read: PromiseLike<{ data: unknown; error: { message: string } | null }>
): Promise<T[]> {
  const { data, error } = await read;
  if (error) throw new Error(`late buyers: ${error.message}`);
  return (data ?? []) as T[];
}

/** The clerk ids of those the guarantee does not cover for it. Throws when it cannot be read. */
export async function lateBuyers(
  db: UntypedAdmin,
  clerkIds: readonly string[],
  now: Date = new Date()
): Promise<Set<string>> {
  if (!clerkIds.length) return new Set();
  const grants = await rows<{ user_id: string; starts_at: string }>(
    db
      .from("plan_grants")
      .select("user_id, starts_at")
      .in("user_id", [...new Set(clerkIds)])
      .eq("plan_id", "cohort")
      .eq("source", "purchase")
      .is("revoked_at", null)
  );
  if (!grants.length) return new Set();
  const users = await rows<{ id: string; clerk_id: string }>(
    db
      .from("users")
      .select("id, clerk_id")
      .in("clerk_id", [...new Set(grants.map((g) => g.user_id))])
  );
  const seats = await rows<{ user_id: string; cohort_id: string }>(
    db
      .from("cohort_members")
      .select("user_id, cohort_id")
      .in(
        "user_id",
        users.map((u) => u.id)
      )
  );
  if (!seats.length) return new Set();
  const classes = await rows<{ cohort_id: string; scheduled_start: string }>(
    db
      .from("sessions")
      .select("cohort_id, scheduled_start")
      .in("cohort_id", [...new Set(seats.map((s) => s.cohort_id))])
      .neq("status", "cancelled")
      .order("scheduled_start")
  );
  const first = new Map<string, number>();
  for (const c of classes)
    if (!first.has(c.cohort_id)) first.set(c.cohort_id, Date.parse(c.scheduled_start));
  // a plan never starts before it is paid, so one that starts before the first class was paid in time
  const maybe = users.filter((u) =>
    grants.some(
      (g) =>
        g.user_id === u.clerk_id &&
        seats.some(
          (s) =>
            s.user_id === u.id && Date.parse(g.starts_at) >= (first.get(s.cohort_id) ?? Infinity)
        )
    )
  );
  const read = await Promise.all(
    maybe.map((u) => readGuarantee({ id: u.id, clerkId: u.clerk_id }, now))
  );
  return new Set(maybe.flatMap((u, i) => (read[i]?.late ? [u.clerk_id] : [])));
}
