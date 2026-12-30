import "server-only";
/*
 * More of Today's lists (./needs.ts): what someone is owed and only he can give. Each row leaves by
 * itself once the thing is done where its button leads.
 */
import { pausedForAdmin } from "@/lib/chat/pause";
import { payWaiting } from "@/lib/tutor-pay/waiting";
import { DAY } from "./db";
import { day, facts } from "./needs-read";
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

/** Tutors whose pay waits for his yes: they cannot pay it out before. Late after a week. */
export async function tutorPay(now: number): Promise<Need[]> {
  return (await payWaiting(now)).map((t) => ({
    kind: "pay",
    id: `pay:${t.tutorId}`,
    title: t.name,
    detail: `${t.sessions === 1 ? "1 session" : `${t.sessions} sessions`} to approve, ${dollars(t.dollars)}`,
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
