"use server";

// Tutor pay: whether pay waits for the admin's approval, set a tutor's rate, approve a session's pay (one, or all of a tutor's ready ones), put
// one on hold and release it. Zod first, then the real admin role, then a change that only matches
// a pay record in the state the press expects, so a second press or a stale page changes nothing.
// No money moves here: the tutor's own Pay out sends it (src/app/tutor/_portal/payout-actions.ts).
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { logAbout } from "@/lib/admin/portal/act-log";
import { logAdmin } from "@/lib/admin/portal/activity";
import { adb } from "@/lib/admin/portal/db";
import { rateSchema } from "@/lib/tutor-pay/rules";
import { setPayNeedsApproval } from "@/lib/tutor-pay/setting";

type Result = { ok: true; message?: string } | { ok: false; error: string };

async function guarded(fn: (admin: AdminUser) => Promise<Result>): Promise<Result> {
  try {
    const admin = await requireAdmin();
    const r = await fn(admin);
    revalidatePath("/admin/money");
    return r;
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    console.error("[admin/tutor-pay]", err);
    return { ok: false, error: "Something went wrong. Nothing was changed." };
  }
}

/** "$40", or "$42.50" when there are cents. */
const dollars = (n: number) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
  });
type Paid = { tutor_id: string; payout_amount: number | string | null };
const sum = (list: Paid[]) =>
  Math.round(list.reduce((t, s) => t + Number(s.payout_amount ?? 0), 0) * 100) / 100;
const PAID = "id, tutor_id, payout_amount";

const first = (e: z.ZodError) => e.issues[0]?.message ?? "Check what you typed.";

const approvalInput = z.object({ on: z.boolean() });

/** Whether a tutor can pay out only what the admin approved. His to change at any time. */
export async function setPayApproval(input: unknown): Promise<Result> {
  const v = approvalInput.safeParse(input);
  if (!v.success) return { ok: false, error: "Check what you chose." };
  return guarded(async (admin) => {
    await setPayNeedsApproval(v.data.on, admin.userId);
    await logAdmin(
      admin,
      "pay approval",
      "setting:pay-approval",
      v.data.on ? "Tutor pay waits for approval" : "Tutor pay no longer waits for approval"
    );
    return {
      ok: true,
      message: v.data.on
        ? "Pay now waits for your approval."
        : "Tutors can now pay out without your approval.",
    };
  });
}

const rateInput = z.object({ tutorId: z.string().uuid(), rate: rateSchema });

/** A tutor's hourly rate. It prices statuses sent from now on; pay already recorded keeps its amount. */
export async function setTutorRate(input: unknown): Promise<Result> {
  const v = rateInput.safeParse(input);
  if (!v.success) return { ok: false, error: first(v.error) };
  return guarded(async (admin) => {
    const before = await adb()
      .from("users")
      .select("hourly_rate")
      .eq("id", v.data.tutorId)
      .eq("role", "tutor")
      .maybeSingle();
    const was = (before.data as { hourly_rate: number | string | null } | null)?.hourly_rate;
    const { data, error } = await adb()
      .from("users")
      .update({ hourly_rate: v.data.rate })
      .eq("id", v.data.tutorId)
      .eq("role", "tutor")
      .select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) return { ok: false, error: "That tutor was not found." };
    const now = dollars(v.data.rate);
    await logAbout(admin, "rate changed", v.data.tutorId, (name) =>
      was === null || was === undefined
        ? `Set the rate of ${name} to ${now} an hour${before.error ? " (the old one could not be read)" : ""}`
        : `Changed the rate of ${name} from ${dollars(Number(was))} to ${now} an hour`
    );
    return { ok: true, message: "Rate saved." };
  });
}

const sessionInput = z.object({ sessionId: z.string().uuid() });
const tutorInput = z.object({ tutorId: z.string().uuid() });

/** A pay record still waiting on the admin: status sent, not approved, not held, not asked for. */
const waiting = (q: ReturnType<ReturnType<typeof adb>["from"]>, admin: AdminUser) =>
  q
    .update({
      pay_approved_at: new Date().toISOString(),
      pay_approved_by_user_id: admin.userId,
    })
    .eq("payout_status", "pending")
    .is("pay_approved_at", null)
    .is("pay_held_at", null);

export async function approveSessionPay(input: unknown): Promise<Result> {
  const v = sessionInput.safeParse(input);
  if (!v.success) return { ok: false, error: "That session was not found." };
  return guarded(async (admin) => {
    const { data, error } = await waiting(adb().from("sessions"), admin)
      .eq("id", v.data.sessionId)
      .select(PAID);
    if (error) throw new Error(error.message);
    const done = (data ?? []) as Paid[];
    if (!done.length) return { ok: false, error: "That session's pay is not waiting on you." };
    await logAbout(
      admin,
      "pay approved",
      done[0].tutor_id,
      (name) => `Approved ${dollars(sum(done))} for 1 session of ${name}`
    );
    return { ok: true, message: "Approved." };
  });
}

/** Every ready session of one tutor, in one press. Held ones stay held. */
export async function approveAllPay(input: unknown): Promise<Result> {
  const v = tutorInput.safeParse(input);
  if (!v.success) return { ok: false, error: "That tutor was not found." };
  return guarded(async (admin) => {
    const { data, error } = await waiting(adb().from("sessions"), admin)
      .eq("tutor_id", v.data.tutorId)
      .select(PAID);
    if (error) throw new Error(error.message);
    const done = (data ?? []) as Paid[];
    if (!done.length) return { ok: false, error: "Nothing is waiting for this tutor." };
    const said = done.length === 1 ? "1 session" : `${done.length} sessions`;
    await logAbout(
      admin,
      "pay approved",
      v.data.tutorId,
      (name) => `Approved ${dollars(sum(done))} for ${said} of ${name}`
    );
    return { ok: true, message: `${said} approved.` };
  });
}

/** Hold one session's pay: it cannot be approved or paid out until it is released. An approval
 *  already given is taken back. Only while the pay is still with Karman. */
export async function holdSessionPay(input: unknown): Promise<Result> {
  const v = sessionInput.safeParse(input);
  if (!v.success) return { ok: false, error: "That session was not found." };
  return guarded(async (admin) => {
    const { data, error } = await adb()
      .from("sessions")
      .update({
        pay_held_at: new Date().toISOString(),
        pay_approved_at: null,
        pay_approved_by_user_id: null,
      })
      .eq("id", v.data.sessionId)
      .eq("payout_status", "pending")
      .is("pay_held_at", null)
      .select(PAID);
    if (error) throw new Error(error.message);
    const done = (data ?? []) as Paid[];
    if (!done.length)
      return { ok: false, error: "That pay has already gone out, or is already on hold." };
    await logAbout(
      admin,
      "pay held",
      done[0].tutor_id,
      (name) => `Held ${dollars(sum(done))} for 1 session of ${name}`
    );
    return { ok: true, message: "On hold." };
  });
}

/** Take the hold off. The session is ready again and still needs approving. */
export async function releaseSessionPay(input: unknown): Promise<Result> {
  const v = sessionInput.safeParse(input);
  if (!v.success) return { ok: false, error: "That session was not found." };
  return guarded(async (admin) => {
    const { data, error } = await adb()
      .from("sessions")
      .update({ pay_held_at: null })
      .eq("id", v.data.sessionId)
      .eq("payout_status", "pending")
      .not("pay_held_at", "is", null)
      .select(PAID);
    if (error) throw new Error(error.message);
    const done = (data ?? []) as Paid[];
    if (!done.length) return { ok: false, error: "That session is not on hold." };
    await logAbout(
      admin,
      "pay released",
      done[0].tutor_id,
      (name) => `Released ${dollars(sum(done))} for 1 session of ${name}`
    );
    return { ok: true, message: "Released." };
  });
}
