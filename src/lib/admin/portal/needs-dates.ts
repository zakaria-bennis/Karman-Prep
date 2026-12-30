import "server-only";
/*
 * More of Today's lists (./needs.ts): what comes due on a day, such as a school's time.
 */
import { centralDay } from "@/lib/dates/test-day";
import { between } from "@/lib/portal/progress";
import { SOON_DAYS } from "@/lib/school/ending";
import { renewalIsSet } from "@/lib/school/terms";
import { adb, DAY } from "./db";
import { day, facts, must, peopleBy } from "./needs-read";
import type { Need } from "./needs-types";

const LAST_DAYS = 7;

/** What a school's time asks of him today, or null: the renewal that failed first, then a time that is
 *  over or ends within the month with no renewal set. */
export function schoolTimeToSay(
  s: { free_until: string; billing_status: string },
  today: string
): { state: "failed" | "over" | "soon"; detail: string; late: boolean } | null {
  if (s.billing_status === "past_due")
    return { state: "failed", detail: "Their renewal payment failed", late: true };
  if (renewalIsSet(s.billing_status)) return null;
  const until = s.free_until.slice(0, 10);
  const left = between(today, until);
  if (left < 0)
    return { state: "over", detail: `Time ended ${day(until)}, not renewed`, late: true };
  if (left > SOON_DAYS) return null;
  return {
    state: "soon",
    detail: `Time ends ${day(until)}, no renewal set`,
    late: left <= LAST_DAYS,
  };
}

/** Schools whose time is about to end, has ended, or whose renewal failed. One leaves by itself once the
 *  school renews or its date moves; one that will not go on leaves when he marks it done. */
export async function schoolTimes(now: number): Promise<Need[]> {
  const db = adb();
  const today = centralDay(new Date(now));
  const all = await must<{
    id: string;
    name: string;
    free_until: string;
    billing_status: string;
    updated_at: string;
    contact_email: string | null;
  }>(db.from("schools").select("id, name, free_until, billing_status, updated_at, contact_email"));
  const say = all.flatMap((s) => {
    const term = schoolTimeToSay(s, today);
    return term ? [{ ...s, term }] : [];
  });
  if (!say.length) return [];
  const ids = say.map((s) => s.id);
  const [members, seats] = await Promise.all([
    must<{ school_id: string; user_id: string }>(
      db
        .from("school_members")
        .select("school_id, user_id")
        .eq("role", "admin")
        .in("school_id", ids)
    ),
    must<{ school_id: string }>(
      db.from("school_seats").select("school_id").is("removed_at", null).in("school_id", ids)
    ),
  ]);
  const who = await peopleBy(
    "id",
    members.map((m) => m.user_id)
  );
  return say.map(({ term, ...s }): Need => {
    const until = s.free_until.slice(0, 10);
    const ends = Date.parse(`${until}T12:00:00Z`);
    const admin = members.find((m) => m.school_id === s.id);
    return {
      kind: "term",
      // a new state, or a new date, is a new thing to know: what he marked done does not hide it
      id: `term:${s.id}:${until}:${term.state}`,
      title: s.name,
      detail: term.detail,
      at:
        term.state === "failed"
          ? s.updated_at
          : new Date(term.state === "over" ? ends : ends - SOON_DAYS * DAY).toISOString(),
      late: term.late,
      facts: facts([
        ["Students", seats.filter((x) => x.school_id === s.id).length],
        [term.state === "over" ? "Ended" : "Ends", day(until)],
      ]),
      email: s.contact_email ?? who.get(admin?.user_id ?? "")?.email ?? null,
      page: "/admin/schools",
    };
  });
}
