// A missed class made up at a workshop (offer.ts, GUARANTEE.classMakeUpsAllowed; founder, 2026-12-30: it
// counts when the student presses Join in the portal, and the tutor marks nothing). A Cohort student may make
// up one class; it then counts as attended wherever the guarantee is read: the student's page, the parent's,
// the class pages of the admin and the tutor, and the emails. The class itself still reads as missed on a
// schedule, because they were not in it.
import { GUARANTEE } from "@/lib/marketing/offer";
import type { UntypedAdmin } from "@/lib/school/db";

/** The missed classes that are made up, by when each began: one workshop makes up one class missed before it. */
export function madeUp(missedAt: readonly string[], joinedAt: readonly string[]): Set<string> {
  const free = [...joinedAt].sort((a, b) => Date.parse(a) - Date.parse(b));
  const out = new Set<string>();
  for (const at of [...missedAt].sort((a, b) => Date.parse(a) - Date.parse(b))) {
    if (out.size >= GUARANTEE.classMakeUpsAllowed) break;
    const i = free.findIndex((w) => Date.parse(w) > Date.parse(at));
    if (i < 0) continue;
    free.splice(i, 1);
    out.add(at);
  }
  return out;
}

/** How many classes still count as missed. */
export const stillMissed = (missedAt: readonly string[], joinedAt: readonly string[]): number =>
  missedAt.length - madeUp(missedAt, joinedAt).size;

/** When each workshop these students joined began, by users.id. One called off counts for nothing. Throws when
 *  it cannot be read: a made-up class would read as missed. */
export async function workshopsJoined(
  db: UntypedAdmin,
  userIds: readonly string[]
): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  for (let i = 0; i < userIds.length; i += 100) {
    const { data, error } = await db
      .from("live_event_rsvps")
      .select("user_id, event_id")
      .in("user_id", userIds.slice(i, i + 100))
      .not("joined_at", "is", null)
      .limit(1000);
    if (error) throw new Error(`workshops joined: ${error.message}`);
    const joined = (data ?? []) as { user_id: string; event_id: string }[];
    if (!joined.length) continue;
    const events = await db
      .from("live_events")
      .select("id, starts_at")
      .in("id", [...new Set(joined.map((j) => j.event_id))])
      .eq("kind", "workshop")
      .is("cancelled_at", null);
    if (events.error) throw new Error(`workshops joined: ${events.error.message}`);
    const startOf = new Map(
      ((events.data ?? []) as { id: string; starts_at: string }[]).map((e) => [e.id, e.starts_at])
    );
    for (const j of joined) {
      const at = startOf.get(j.event_id);
      if (at) out.set(j.user_id, [...(out.get(j.user_id) ?? []), at]);
    }
  }
  return out;
}

/** Each student's classes still counting as missed, from the tutor's marks (attendance), by users.id. When the
 *  workshops could not be read the absences are counted as they are, and the page still opens. */
export async function classesMissed(
  db: UntypedAdmin,
  marks: readonly { session_id: string; student_user_id: string; present: boolean }[],
  startOf: ReadonlyMap<string, string>
): Promise<Map<string, number>> {
  const gone = new Map<string, string[]>();
  for (const m of marks) {
    const at = startOf.get(m.session_id);
    if (!m.present && at) gone.set(m.student_user_id, [...(gone.get(m.student_user_id) ?? []), at]);
  }
  const joined = await workshopsJoined(db, [...gone.keys()]).catch((e: unknown) => {
    console.error("[guarantee] the workshops joined could not be read:", e);
    return new Map<string, string[]>();
  });
  return new Map([...gone].map(([id, at]) => [id, stillMissed(at, joined.get(id) ?? [])]));
}
