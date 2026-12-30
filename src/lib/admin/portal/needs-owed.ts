import "server-only";
/*
 * More of Today's lists (./needs.ts): what someone is owed and only he can give. Each row leaves by
 * itself once the thing is done where its button leads.
 */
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
