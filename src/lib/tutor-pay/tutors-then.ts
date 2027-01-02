import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAll, readByIds } from "@/lib/db/read-all";
import { createAdminClient } from "@/lib/supabase/server";
import { rateAt, roleAt, type ClassFacts, type TutorChange } from "./class-rules";

/** What decides the pay of a class or a workshop about whoever taught it: their role and rate at that moment, and
 *  whether they are on a school's staff. Throws when it cannot be read. */
export async function tutorsThen(
  ids: readonly string[]
): Promise<(tutorId: string, at: string) => Pick<ClassFacts, "role" | "rate" | "school">> {
  const d = createAdminClient() as unknown as SupabaseClient;
  const of = <T>(table: string, columns: string, key: string, order: string) =>
    readByIds([...new Set(ids)], (some) =>
      readAll<T>((a, b) =>
        d.from(table).select(columns).in(key, some).order(order).range(a, b).returns<T[]>()
      )
    );
  const [people, changes, staff] = await Promise.all([
    of<{ id: string; role: string | null; hourly_rate: number | string | null }>(
      "users",
      "id, role, hourly_rate",
      "id",
      "id"
    ),
    of<TutorChange & { tutor_user_id: string }>(
      "tutor_rate_changes",
      "tutor_user_id, was, role_was, changed_at",
      "tutor_user_id",
      "id"
    ),
    of<{ user_id: string }>("school_members", "user_id", "user_id", "user_id"),
  ]);
  const who = new Map(people.map((p) => [p.id, p]));
  const school = new Set(staff.map((s) => s.user_id));
  return (tutorId, at) => {
    const now = who.get(tutorId);
    const theirs = changes.filter((c) => c.tutor_user_id === tutorId);
    return {
      role: roleAt(now?.role ?? null, theirs, at),
      rate: rateAt(now?.hourly_rate ?? null, theirs, at),
      school: school.has(tutorId),
    };
  };
}
