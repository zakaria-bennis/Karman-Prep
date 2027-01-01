import "server-only";
/*
 * More of Today's lists (./needs.ts): what someone is owed and only he can give. Each row leaves by
 * itself once the thing is done where its button leads.
 */
import { pausedForAdmin } from "@/lib/chat/pause";
import { payWaiting, type PayWaiting } from "@/lib/tutor-pay/waiting";
import { allPrograms, openPrograms } from "@/lib/reserve/programs";
import { DAY, adb } from "./db";
import { day, facts, must } from "./needs-read";
import type { Need } from "./needs-types";
import { waitingForTutor } from "./private";

/** Families who paid for Private and have no tutor yet. Late after a day. */
export async function noTutor(now: number): Promise<Need[]> {
  return (await waitingForTutor()).map((s) => ({
    kind: "private",
    id: `private:${s.id}`,
    title: s.name,
    detail: `Paid for ${s.plan}, no tutor yet`,
    at: s.since,
    late: now - Date.parse(s.since) > DAY,
    facts: facts([
      ["Plan", s.plan],
      ["Bought", day(s.since)],
    ]),
    email: s.email,
    page: `/admin/people/${s.id}`,
  }));
}

const dollars = (n: number) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
  });

const sessionsOf = (n: number) => (n === 1 ? "1 session" : `${n} sessions`);
const payDetail = ({ sessions, dollars: sum, approved, left }: PayWaiting) =>
  [
    sessions && `${sessionsOf(sessions)} to approve, ${dollars(sum)}`,
    approved.sessions && `${sessionsOf(approved.sessions)} approved, ${dollars(approved.dollars)}`,
    left &&
      (approved.sessions
        ? "They can pay it out once they are a tutor again"
        : "Not a tutor here now"),
  ]
    .filter(Boolean)
    .join(". ");

/** Tutors whose pay waits for his yes, and one who has left until their pay is out. Late after a week. */
export async function tutorPay(now: number): Promise<Need[]> {
  return (await payWaiting(now)).map((t) => ({
    kind: "pay",
    id: `pay:${t.tutorId}`,
    title: t.name,
    detail: payDetail(t),
    at: t.since,
    late: now - Date.parse(t.since) > 7 * DAY,
    facts: facts([["First taught", day(t.since)]]),
    email: null,
    page: "/admin/money?tab=pay",
  }));
}

/** Students paused from chat whom no tutor will review: only he can end the pause. One with a tutor is
 *  on that tutor's Today. */
export async function paused(): Promise<Need[]> {
  return (await pausedForAdmin())
    .filter((s) => !s.tutor)
    .map((s) => ({
      kind: "paused",
      id: `paused:${s.userUuid}`,
      title: s.name,
      detail: "Paused from chat, with no tutor to review it",
      at: s.pausedAt,
      facts: facts([
        ["Since", day(s.pausedAt)],
        ["Strikes", s.strikes],
      ]),
      email: null,
      page: "/admin/moderation",
    }));
}

/** Classes on sale that nobody teaches yet: one goes on sale by itself when an earlier one closes
 *  (reserve/programs.ts). Gone once a class for its SAT is made, with its tutor. Late three weeks before it
 *  starts. */
export async function newClasses(now: number): Promise<Need[]> {
  const open = openPrograms(new Date(now));
  if (!open.length) return [];
  const made = await must<{ sat_date: string }>(
    adb()
      .from("cohorts")
      .select("sat_date")
      .eq("tier", "small_group")
      .is("archived_at", null)
      .in(
        "sat_date",
        open.map((p) => p.satDate)
      )
  );
  const has = new Set(made.map((c) => c.sat_date.slice(0, 10)));
  const all = allPrograms();
  return open
    .filter((p) => !has.has(p.satDate))
    .map((p) => ({
      kind: "class",
      id: `class:${p.id}`,
      title: `Class for the ${p.sat} SAT`,
      detail: "On sale, no tutor yet",
      // it went on sale when the class three before it closed
      at: `${all[Math.max(0, all.findIndex((x) => x.id === p.id) - 3)].closeDay}T18:00:00.000Z`,
      late: Date.parse(p.startDate) - now < 21 * DAY,
      facts: facts([
        ["Starts", `${p.starts.charAt(0).toUpperCase()}${p.starts.slice(1)}`],
        ["Registration closes", day(p.closeDay)],
      ]),
      email: null,
      page: `/admin/cohorts?sat=${p.satDate}`,
    }));
}
