/*
 * Who pays, decides (review of PR 406, 2026-12-17). A renewing plan is stored under the student's
 * id, but a parent may pay for it: the Stripe customer is then the parent's. Every billing read and
 * action asks one question first: is the signed-in account the one that pays for this plan
 * (isPayer: the customer was made for this account, or carries its email)?
 *
 *   the student, paying for themself   sees and changes everything, as before
 *   the student, a parent paying       sees the plan and its dates, and one line; no card, no amounts
 *   the paying parent                  the same cards, for that child, in the parent portal
 *   another connected parent           the plan and its dates; changes nothing
 *
 * An admin previewing a student or viewing as a parent reads what that account would read and
 * changes nothing. Server only.
 */
import "server-only";
import { safeAuth } from "@/lib/auth/dev-auth";
import { isPayer } from "@/lib/billing-portal/stripe";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { PREVIEW, find, portalDb, type Failure, type Student } from "./own-student";
import { isDev, type Row } from "./billing-stripe";
import { OTHER_PAYS, PARENT_PAYS } from "./billing-model";

export interface Billing {
  /** Whose plan it is. */
  student: Student;
  /** Who is signed in: the student, or a parent connected to them. */
  viewer: { clerkId: string; email: string | null; parent: boolean };
}

/** Also said on a page left open while the student was disconnected on another device: the plan can still be on. */
export const NOT_CONNECTED =
  "That student isn't connected to you. If you pay for their plan, it's still on. Load this page again, and find it in Account under \"Plans you pay for\".";

/** The plan's student and the signed-in account, or why not. `change`: refused while an admin
 *  previews or views as someone, as every change in the portals is. */
export async function billingFor(
  child: string | undefined,
  change: boolean
): Promise<({ ok: true } & Billing) | Failure> {
  const { userId } = await safeAuth();
  if (!userId) return { ok: false, error: "Sign in again to make changes." };
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
  if (change && isImpersonating) return { ok: false, error: PREVIEW };
  const me = await find(clerkId);
  if (!me) return { ok: false, error: "We couldn't find your account. Sign in again." };
  if (!child) {
    if (change && me.role !== "student")
      return { ok: false, error: "Only a student account can change this." };
    return {
      ok: true,
      student: me,
      viewer: { clerkId: me.clerkId, email: me.email, parent: false },
    };
  }
  const away = { ok: false as const, error: NOT_CONNECTED };
  if (me.role !== "parent") return away;
  const { data, error } = await portalDb()
    .from("parent_student_links")
    .select("student:users!parent_student_links_student_user_id_fkey (clerk_id, role)")
    .eq("parent_user_id", me.id)
    .eq("student_user_id", child)
    .maybeSingle();
  if (error) throw error;
  const linked = (data as { student: { clerk_id: string; role: string | null } | null } | null)
    ?.student;
  if (!linked || linked.role !== "student") return away;
  const student = await find(linked.clerk_id);
  if (!student) return away;
  return { ok: true, student, viewer: { clerkId: me.clerkId, email: me.email, parent: true } };
}

/** Whether the signed-in account pays for this plan. A development seed's plan is the student's own. */
export async function pays(row: Row, viewer: Billing["viewer"]): Promise<boolean> {
  if (isDev(row.stripe_customer_id) || isDev(row.stripe_subscription_id))
    return !viewer.parent && viewer.clerkId === row.user_id;
  return isPayer(row.stripe_customer_id, viewer);
}

/** The refusal for an account that does not pay. */
export const notPayer = (viewer: Billing["viewer"]): Failure => ({
  ok: false,
  error: viewer.parent ? OTHER_PAYS : PARENT_PAYS,
});
