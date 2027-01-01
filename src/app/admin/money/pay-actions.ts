"use server";

// Tutor pay: whether pay waits for the admin's approval, set a tutor's rate, approve a session's pay (one, or all of a tutor's ready ones), put
// one on hold and release it. Zod first, then the real admin role, then a change that only matches
// a pay record in the state the press expects, so a second press or a stale page changes nothing.
// No money moves here: the tutor's own Pay out sends it (src/app/tutor/_portal/payout-actions.ts).
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { adb } from "@/lib/admin/portal/db";
import { rateSchema } from "@/lib/tutor-pay/rate-schema";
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

const first = (e: z.ZodError) => e.issues[0]?.message ?? "Check what you typed.";

const approvalInput = z.object({ on: z.boolean() });

/** Whether a tutor can pay out only what the admin approved. His to change at any time. */
export async function setPayApproval(input: unknown): Promise<Result> {
  const v = approvalInput.safeParse(input);
  if (!v.success) return { ok: false, error: "Check what you chose." };
  return guarded(async (admin) => {
    await setPayNeedsApproval(v.data.on, admin.userId);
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
  return guarded(async () => {
    const { data, error } = await adb()
      .from("users")
      .update({ hourly_rate: v.data.rate })
      .eq("id", v.data.tutorId)
      .eq("role", "tutor")
      .select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) return { ok: false, error: "That tutor was not found." };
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
    .neq("status", "cancelled")
    .is("pay_approved_at", null)
    .is("pay_held_at", null);

export async function approveSessionPay(input: unknown): Promise<Result> {
  const v = sessionInput.safeParse(input);
  if (!v.success) return { ok: false, error: "That session was not found." };
  return guarded(async (admin) => {
    const { data, error } = await waiting(adb().from("sessions"), admin)
      .eq("id", v.data.sessionId)
      .select("id");
    if (error) throw new Error(error.message);
    return data?.length
      ? { ok: true, message: "Approved." }
      : { ok: false, error: "That session's pay is not waiting on you." };
  });
}

/** Every ready session of one tutor, in one press. Held ones stay held. */
export async function approveAllPay(input: unknown): Promise<Result> {
  const v = tutorInput.safeParse(input);
  if (!v.success) return { ok: false, error: "That tutor was not found." };
  return guarded(async (admin) => {
    const { data, error } = await waiting(adb().from("sessions"), admin)
      .eq("tutor_id", v.data.tutorId)
      .select("id");
    if (error) throw new Error(error.message);
    const n = data?.length ?? 0;
    return n
      ? { ok: true, message: n === 1 ? "1 session approved." : `${n} sessions approved.` }
      : { ok: false, error: "Nothing is waiting for this tutor." };
  });
}

/** Hold one session's pay: it cannot be approved or paid out until it is released. An approval
 *  already given is taken back. Only while the pay is still with Karman. Pay the site holds by itself
 *  becomes his own hold, which the site never takes off (src/lib/tutor-pay/hold.ts). */
export async function holdSessionPay(input: unknown): Promise<Result> {
  const v = sessionInput.safeParse(input);
  if (!v.success) return { ok: false, error: "That session was not found." };
  return guarded(async () => {
    const { data, error } = await adb()
      .from("sessions")
      .update({
        pay_held_at: new Date().toISOString(),
        pay_held_for: null,
        pay_approved_at: null,
        pay_approved_by_user_id: null,
      })
      .eq("id", v.data.sessionId)
      .eq("payout_status", "pending")
      .or("pay_held_at.is.null,pay_held_for.not.is.null")
      .select("id");
    if (error) throw new Error(error.message);
    return data?.length
      ? { ok: true, message: "On hold." }
      : { ok: false, error: "That pay has already gone out, or is already on hold." };
  });
}

/** Take the hold off. The session is ready again and still needs approving. */
export async function releaseSessionPay(input: unknown): Promise<Result> {
  const v = sessionInput.safeParse(input);
  if (!v.success) return { ok: false, error: "That session was not found." };
  return guarded(async () => {
    const { data, error } = await adb()
      .from("sessions")
      .update({ pay_held_at: null, pay_held_for: null })
      .eq("id", v.data.sessionId)
      .eq("payout_status", "pending")
      .not("pay_held_at", "is", null)
      .select("id");
    if (error) throw new Error(error.message);
    return data?.length
      ? { ok: true, message: "Released." }
      : { ok: false, error: "That session is not on hold." };
  });
}
