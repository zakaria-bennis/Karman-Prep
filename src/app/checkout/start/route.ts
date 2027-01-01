// ============================================================
// GET /checkout/start?plan=pro&term=quarter
// The plan buttons: a signed-in visitor goes straight to the payment
// for that plan (our own page for Pro, Stripe's for the rest). An account comes before any payment (founder,
// 2026-11-25), so a visitor without one goes through Get started and
// comes back here with the same plan.
// If checkout can't open (already on a plan, a cohort seat not held
// yet), the visitor lands on Billing, with the plan picked when it is
// Pro (Billing's own card), or on the page startCheckout
// names for that refusal. When it failed rather than refused (Stripe or
// our side broke: a throw, a 5xx, or no email on the account), Billing is
// told so (?said=checkout-failed): it says its own "could not open" line,
// and a student, sent on to Settings, Plan, is told there. Stripe's own
// Back link never comes here (cancelPath), so a plain return says nothing.
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { visitorOrigin } from "@/lib/checkout/origin";
import { safeAuth } from "@/lib/auth/dev-auth";
import { PRIVATE_PACKAGES, PRO_PLAN } from "@/lib/marketing/offer";
import { unknownBuyer } from "@/lib/checkout/who-for";
import { NO_EMAIL, startCheckout } from "@/lib/integrations/stripe/start-checkout";

/** Only these query values pass through; startCheckout validates them again. */
const querySchema = z.object({
  plan: z.string().trim().max(40).optional(),
  term: z.string().trim().max(10).optional(),
  cohortId: z.string().trim().max(60).optional(),
  payment: z.string().trim().max(20).optional(),
  /** A parent's pick: the connected student a private package is for (users.id). */
  forStudent: z.string().trim().max(40).optional(),
});

/** The plans a student's account holds that anyone can buy by themself. */
const ASKED_FOR = new Set<string>([PRO_PLAN.id, ...PRIVATE_PACKAGES.map((p) => p.id)]);

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const origin = visitorOrigin(req);
  const query = querySchema.safeParse({
    plan: searchParams.get("plan") ?? undefined,
    term: searchParams.get("term") ?? undefined,
    cohortId: searchParams.get("cohortId") ?? undefined,
    payment: searchParams.get("payment") ?? undefined,
    forStudent: searchParams.get("for") ?? undefined,
  });
  const input = query.success ? query.data : {};

  // Back here after sign-up, with the same plan.
  const here = new URL("/checkout/start", origin);
  for (const [key, value] of Object.entries(input))
    if (value) here.searchParams.set(key === "forStudent" ? "for" : key, value);

  const { userId } = await safeAuth();
  if (!userId) {
    const signUp = new URL("/auth/sign-up", origin);
    signUp.searchParams.set("redirect_url", `${here.pathname}${here.search}`);
    return NextResponse.redirect(signUp, 303);
  }

  // a new account that never said whose it is: asked once, so a parent does not become the student
  if (ASKED_FOR.has(input.plan ?? "") && searchParams.get("who") !== "student") {
    if (await unknownBuyer(userId)) {
      const who = new URL("/checkout/who", origin);
      who.searchParams.set("plan", input.plan!);
      if (input.term) who.searchParams.set("term", input.term);
      return NextResponse.redirect(who, 303);
    }
  }

  let failed = false;
  try {
    const result = await startCheckout(userId, input);
    // Stripe's page, or our own payment page (a path on this site)
    if (result.ok) {
      const to = new URL(result.url, origin);
      // back from a bank payment that failed: the new payment page says so (checkout/pay)
      if (searchParams.get("retry") === "bank" && to.origin === origin)
        to.searchParams.set("retry", "bank");
      return NextResponse.redirect(to, 303);
    }
    console.warn(`[checkout/start] ${result.status}: ${result.error}`);
    if (result.redirect) return NextResponse.redirect(new URL(result.redirect, origin), 303);
    failed = result.status >= 500 || result.error === NO_EMAIL;
  } catch (error) {
    console.error("[checkout/start] Error:", error);
    failed = true;
  }
  const billing = new URL("/billing", origin);
  if (input.plan) billing.searchParams.set("plan", input.plan);
  if (input.term) billing.searchParams.set("term", input.term);
  if (failed) billing.searchParams.set("said", "checkout-failed");
  return NextResponse.redirect(billing, 303);
}
