// ============================================================
// POST /api/stripe/portal
// Opens the Stripe Customer Portal for card and invoices only (the /billing page's button). Ending
// or changing a plan happens on Karman's own billing page (billing-actions.ts,
// plan-change-actions.ts), so this portal offers no "Cancel plan" and no plan switch. Only for the
// account that pays: a plan a parent pays for opens nothing here for the student (billing-payer.ts).
// ============================================================

import { NextResponse } from "next/server";
import { safeAuth } from "@/lib/auth/dev-auth";
import { stripe } from "@/lib/integrations/stripe/client";
import { isPayer, noCancelConfiguration } from "@/lib/billing-portal/stripe";
import { PARENT_PAYS } from "@/lib/portal/billing-model";
import { createAdminClient } from "@/lib/supabase/server";
import { pickSubscription } from "@/lib/billing/subscription-pick";

export async function POST() {
  try {
    const { userId } = await safeAuth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = createAdminClient();
    // A student can hold more than one row (an old canceled plan and a new one): the newest live
    // one (active, trialing or past due), else the newest. Unpaid or expired rows are not live.
    const { data: rows, error: lookupError } = await supabase
      .from("subscriptions")
      .select("stripe_customer_id, stripe_subscription_id, status, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (lookupError) throw lookupError;
    const sub = pickSubscription(rows);

    if (!sub?.stripe_customer_id) {
      return NextResponse.json({ error: "No subscription found" }, { status: 404 });
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    try {
      const { data: me, error: meError } = await supabase
        .from("users")
        .select("email")
        .eq("clerk_id", userId)
        .maybeSingle();
      if (meError) throw meError;
      if (!(await isPayer(sub.stripe_customer_id, { clerkId: userId, email: me?.email ?? null })))
        return NextResponse.json({ error: PARENT_PAYS }, { status: 403 });
      const session = await stripe.billingPortal.sessions.create({
        customer: sub.stripe_customer_id,
        return_url: `${appUrl}/billing`,
        configuration: await noCancelConfiguration(),
      });
      return NextResponse.json({ url: session.url });
    } catch (stripeErr) {
      // Typical in dev: the fake 'cus_dev_*' customer doesn't exist in Stripe.
      // The client treats this as "open the in-app fallback modal".
      console.warn("[portal] Stripe portal unavailable:", stripeErr);
      return NextResponse.json(
        { error: "Stripe portal unavailable for this account" },
        { status: 200 } // 200 so client parses JSON and uses fallback UI
      );
    }
  } catch (error) {
    console.error("[portal] Error:", error);
    return NextResponse.json({ error: "Failed to create portal session" }, { status: 500 });
  }
}
