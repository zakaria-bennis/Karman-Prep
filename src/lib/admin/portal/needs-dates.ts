import "server-only";
/*
 * More of Today's lists (./needs.ts): what comes due on a day, a school's time, and
 * the follow-ups he wrote down.
 */
import { centralDay } from "@/lib/dates/test-day";
import { CALL_BACK, SCHOOL_CALL_SOURCE } from "@/lib/marketing/school-call";
import { readAllCounted, readAllOf, readByIds } from "@/lib/db/read-all";
import { between } from "@/lib/portal/progress";
import { SOON_DAYS } from "@/lib/school/ending";
import { renewalIsSet } from "@/lib/school/terms";
import { adb, DAY, fullName } from "./db";
import { day, facts, must, peopleBy, type Person } from "./needs-read";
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
    readByIds(ids, (some) =>
      must<{ school_id: string; user_id: string }>(
        db
          .from("school_members")
          .select("school_id, user_id")
          .eq("role", "admin")
          .in("school_id", some)
      )
    ),
    readAllOf<{ school_id: string }>(ids, (some, from, to, count) =>
      db
        .from("school_seats")
        .select("school_id", count)
        .is("removed_at", null)
        .in("school_id", some)
        .order("id")
        .range(from, to)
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

/** Follow-ups that are due today or late. The one made by a school's own request (CALL_BACK) is not said twice: the
 *  request is a row of its own until he calls or makes the school. */
export async function followUps(now: number): Promise<Need[]> {
  const db = adb();
  const today = centralDay(new Date(now));
  const due = await readAllCounted<{
    id: string;
    contact_key: string;
    title: string;
    due_on: string;
  }>((from, to, count) =>
    db
      .from("crm_tasks")
      .select("id, contact_key, title, due_on", count)
      .is("done_at", null)
      .lte("due_on", today)
      .order("id")
      .range(from, to)
  );
  if (!due.length) return [];
  const keys = [...new Set(due.map((t) => t.contact_key))];
  const ids = keys.flatMap((k) => (k.startsWith("user:") ? [k.slice(5)] : []));
  const emails = keys.filter((k) => !k.startsWith("user:"));
  const [byId, byEmail, leads] = await Promise.all([
    peopleBy("id", ids),
    readByIds(emails, (some) =>
      must<Person>(
        db
          .from("users")
          .select("id, clerk_id, first_name, last_name, email, role")
          .in("email", some)
      )
    ),
    readByIds(emails, (some) =>
      must<{ id: string; email: string; name: string | null; source: string }>(
        db.from("marketing_leads").select("id, email, name, source").in("email", some)
      )
    ),
  ]);
  return due.flatMap((t): Need[] => {
    const asked = leads.filter((l) => l.email === t.contact_key);
    if (t.title.startsWith(CALL_BACK) && asked.some((l) => l.source === SCHOOL_CALL_SOURCE))
      return [];
    const user = t.contact_key.startsWith("user:")
      ? byId.get(t.contact_key.slice(5))
      : byEmail.find((u) => u.email?.toLowerCase() === t.contact_key);
    const lead = asked.find((l) => l.name) ?? asked[0];
    const late = t.due_on < today;
    return [
      {
        kind: "task",
        id: `task:${t.id}`,
        title: user ? fullName(user) : (lead?.name ?? t.contact_key),
        detail: t.title,
        at: `${t.due_on}T12:00:00.000Z`,
        late,
        facts: facts([[late ? "Was due" : "Due", late ? day(t.due_on) : "Today"]]),
        email: user?.email ?? (t.contact_key.includes("@") ? t.contact_key : null),
        page: user ? `/admin/crm/u-${user.id}` : lead ? `/admin/crm/l-${lead.id}` : "/admin/leads",
        contactKey: t.contact_key,
        taskId: t.id,
      },
    ];
  });
}
