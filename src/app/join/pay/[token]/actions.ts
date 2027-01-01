"use server";
/*
 * What a parent can press on the payment page (page.tsx beside it): open Stripe, open their card and
 * cancelling once it is paid, and follow the student. The signed token in the address is what lets a
 * signed-out parent pay; it opens nothing of the student's work.
 */
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { appUrl } from "@/lib/billing-portal/stripe";
import {
  paidPath,
  parentPaid,
  payStudent,
  payerPortalUrl,
  startParentPay,
} from "@/lib/checkout/parent-pay";
import { heldPayer, holdPayer } from "@/lib/checkout/payer-here";
import { billingTermSchema } from "@/lib/integrations/stripe/schemas";
import { becomeParent } from "@/lib/parent/account";
import { askToConnect } from "@/lib/parent/invites";
import { untypedAdmin } from "@/lib/school/db";
import { actionIp, withinLimit } from "@/lib/security/rate-limit";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";

const token = z.string().max(80);
const key = z.string().max(40).nullish();
const checkoutId = z.string().regex(/^cs_[A-Za-z0-9_]{10,200}$/);

export type PayProblem = { say: string } | null;

const NOT_OPENED: PayProblem = {
  say: "The payment page didn't open. Nothing was charged. Try again in a minute.",
};

/** Opens Stripe's checkout for the term picked. */
export async function startPayAction(_was: PayProblem, form: FormData): Promise<PayProblem> {
  const input = z
    .object({ token, term: billingTermSchema })
    .safeParse({ token: form.get("token"), term: form.get("term") });
  if (!input.success) return NOT_OPENED;
  // each press makes a checkout at Stripe, and the page needs no account: one visitor cannot open a
  // stream of them
  if (!(await withinLimit("form", await actionIp()))) return NOT_OPENED;
  let url: string;
  try {
    // signed in or not, the parent's own email is filled in only when it is known
    const { userId } = await safeAuth();
    const { data: me } = userId
      ? await untypedAdmin()
          .from("users")
          .select("email, role")
          .eq("clerk_id", userId)
          .maybeSingle()
      : { data: null };
    const started = await startParentPay(
      input.data.token,
      input.data.term,
      appUrl(),
      me?.role === "parent" ? (me.email as string | null) : null,
      await holdPayer()
    );
    if (!started.ok)
      return {
        say:
          started.reason === "has-plan"
            ? "They already have a plan, so there is nothing to pay."
            : "This link doesn't work anymore. Ask your student to send a new one.",
      };
    url = started.url;
  } catch (error) {
    console.error("[parent-pay] checkout did not open", error);
    return NOT_OPENED;
  }
  redirect(url);
}

/** Stripe's page for the card, the invoices and cancelling, for the one who paid (isCheckoutPayer). */
export async function openCardAction(_was: PayProblem, form: FormData): Promise<PayProblem> {
  const input = z
    .object({ token, paid: checkoutId, k: key })
    .safeParse({ token: form.get("token"), paid: form.get("paid"), k: form.get("k") });
  if (!input.success) return { say: "That didn't open. Try again in a minute." };
  if (!(await withinLimit("form", await actionIp())))
    return { say: "That didn't open. Try again in a minute." };
  let url: string | null;
  try {
    url = await payerPortalUrl(input.data.token, input.data.paid, {
      held: await heldPayer(),
      key: input.data.k,
    });
  } catch (error) {
    console.error("[parent-pay] billing did not open", error);
    url = null;
  }
  if (!url) return { say: "That didn't open. Try again in a minute." };
  redirect(url);
}

/** A signed-in parent asks to follow the student they paid for. The student still says yes in their own
 *  Settings (src/lib/parent/invites.ts): paying never opens a child's work. */
export async function followAction(form: FormData): Promise<void> {
  const input = z
    .object({ token, paid: checkoutId, k: key })
    .safeParse({ token: form.get("token"), paid: form.get("paid"), k: form.get("k") });
  if (!input.success) redirect("/dashboard/parent");
  const back = paidPath(input.data.token, input.data.paid, input.data.k);
  const { userId } = await safeAuth();
  if (!userId) redirect(`/auth/sign-up?redirect_url=${encodeURIComponent(back)}`);
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
  if (isImpersonating) redirect(back);
  const student = await payStudent(input.data.token);
  if (!student) redirect("/dashboard/parent");
  // the student's own account never becomes a parent's
  if (student.clerkId === clerkId) redirect(`${back}&error=role`);
  // only for a checkout that was finished for this student (a bank payment may still be on its way): the
  // paid page says what happened, and lets a real payer check again when Stripe did not answer
  const done = await parentPaid(student, input.data.paid);
  if (!done || done.state === "refused") redirect(back);
  const parent = await becomeParent(clerkId);
  if (!parent.ok) redirect(`${back}&error=role`);
  await askToConnect(student.id, parent.userId);
  redirect("/dashboard/parent");
}
