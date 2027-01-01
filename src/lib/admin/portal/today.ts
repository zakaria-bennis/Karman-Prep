import "server-only";
/*
 * Small rules Today shares with Money: what a sale alert is, and a lead's source in plain words; and
 * what is next on the calendar. What waits on the founder is ./needs.ts, and each day is ./days.ts.
 */
import { adb, DAY, fullName, rows } from "./db";

export type AlertKind = "sale" | "refund" | "failed" | "installment" | "action" | "note";

/** Alerts that only tell him something. A type that is in none of these lists asks him to act: a new
 *  one is never quietly filed away. */
const NOTES = new Set(["late-cancel", "late-move", "plan-canceled", "renewal-paid"]);

/** What kind of thing an alert is: a failed installment or bank payment, and a purchase whose payment
 *  went back or is disputed, read as failed; one that he settles by hand is an action. */
export function alertKind(type: string, subject: string, lines: readonly string[] = []): AlertKind {
  if (type === "sale") return "sale";
  // a refund that left sessions booked: he asks the tutor to cancel them
  if (type === "refund")
    return lines.some((l) => /sessions are still booked/i.test(l)) ? "action" : "refund";
  if (type === "dispute") return /settled/i.test(subject) ? "installment" : "failed";
  if (type === "renewal-failed") return "failed";
  if (type === "bank-failed" || type === "given-back") return "failed";
  if (type === "installment") return /fail|paused/i.test(subject) ? "failed" : "installment";
  if (type === "installments-kept") return "installment";
  if (type === "account-deleted")
    return lines.some((l) => /for you to decide/i.test(l)) ? "action" : "note";
  return NOTES.has(type) ? "note" : "action";
}

/** A lead's source in plain words. */
export function leadWords(source: string): string {
  if (source === "private") return "Asked for a call about Private";
  if (source === "school_call") return "A school asked for a call";
  if (source.startsWith("cohort-")) return "Applied for a cohort";
  if (source === "newsletter") return "Joined the newsletter";
  if (source === "coming-soon") return "Asked to hear when it opens";
  if (source.startsWith("practice-test")) return "Took a practice test";
  return "Left their email";
}

export interface NextUp {
  /** Two sessions can start at one time with students of one name, so each row has an id of its own. */
  id: string;
  title: string;
  /** "Workshop", "Session with Elena Marsh". */
  what: string;
  at: string;
  href: string;
}

type Person = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
};

/** The next private sessions and workshops, soonest first. */
export async function loadNextUp(now = Date.now()): Promise<NextUp[]> {
  const db = adb();
  const from = new Date(now - 60 * 60_000).toISOString();
  const [booked, events] = await Promise.all([
    rows<{ id: string; student_id: string; tutor_id: string | null; scheduled_start: string }>(
      db
        .from("bookings")
        .select("id, student_id, tutor_id, scheduled_start")
        .gte("scheduled_start", from)
        .lte("scheduled_start", new Date(now + 14 * DAY).toISOString())
        .eq("status", "scheduled")
        .is("cohort_id", null)
        .order("scheduled_start")
        .limit(3)
    ),
    rows<{ id: string; title: string; starts_at: string }>(
      db
        .from("live_events")
        .select("id, title, starts_at")
        .eq("kind", "workshop")
        .is("cancelled_at", null)
        .gte("starts_at", from)
        .order("starts_at")
        .limit(2)
    ),
  ]);
  const ids = [...new Set(booked.flatMap((b) => [b.student_id, b.tutor_id]))].filter(
    (x): x is string => !!x
  );
  const names = new Map(
    (ids.length
      ? await rows<Person>(
          db.from("users").select("id, first_name, last_name, email").in("id", ids)
        )
      : []
    ).map((u) => [u.id, fullName(u)])
  );
  return [
    ...booked.map((b) => ({
      id: b.id,
      title: names.get(b.student_id) ?? "A student",
      what: b.tutor_id ? `With ${names.get(b.tutor_id) ?? "a tutor"}` : "Session",
      at: b.scheduled_start,
      href: `/admin/people/${b.student_id}`,
    })),
    ...events.map((e) => ({
      id: e.id,
      title: e.title,
      what: "Workshop",
      at: e.starts_at,
      href: "/admin/workshops",
    })),
  ]
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(0, 3);
}
