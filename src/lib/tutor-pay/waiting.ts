import "server-only";
/*
 * Tutor pay that waits for the founder's yes, a tutor at a time: for Today and the number on Money. The
 * same sessions Money, Tutor pay calls "Ready" (./load.ts). The caller has checked the admin role.
 */
import { adb, fullName } from "@/lib/admin/portal/db";
import { peopleBy } from "@/lib/admin/portal/needs-read";
import { readAll } from "@/lib/db/read-all";
import { payNeedsApproval } from "./setting";

export interface PayWaiting {
  tutorId: string;
  name: string;
  sessions: number;
  dollars: number;
  /** When the one that waits longest was taught. */
  since: string;
}

/** Throws when it cannot be read. */
export async function payWaiting(now = Date.now()): Promise<PayWaiting[]> {
  if (!(await payNeedsApproval())) return [];
  const ready = await readAll<{
    tutor_id: string;
    scheduled_start: string;
    payout_amount: number | string | null;
  }>((from, to) =>
    // "ready" in payStateOf (./rules.ts)
    adb()
      .from("sessions")
      .select("tutor_id, scheduled_start, payout_amount")
      .eq("payout_status", "pending")
      .is("pay_approved_at", null)
      .is("pay_held_at", null)
      .neq("status", "cancelled")
      .lte("scheduled_start", new Date(now).toISOString())
      .order("scheduled_start")
      .order("id")
      .range(from, to)
  );
  const who = await peopleBy(
    "id",
    ready.map((s) => s.tutor_id)
  );
  const out = new Map<string, PayWaiting>();
  for (const s of ready) {
    const u = who.get(s.tutor_id);
    // Tutor pay lists the tutors of today
    if (!u || u.role !== "tutor") continue;
    const t = out.get(u.id) ?? {
      tutorId: u.id,
      name: fullName(u),
      sessions: 0,
      dollars: 0,
      since: s.scheduled_start,
    };
    t.sessions += 1;
    t.dollars = Math.round((t.dollars + Number(s.payout_amount ?? 0)) * 100) / 100;
    out.set(u.id, t);
  }
  return [...out.values()];
}
