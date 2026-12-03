// ============================================================
// POST /api/stripe/portal
// Default behaviour: open the Stripe Customer Portal.
// With { action: "cancel" }: cancel the subscription in-app
// (useful for dev accounts that don't have a real Stripe customer).
// ============================================================

import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { stripe } from "@/lib/integrations/stripe/client";
import { portalConfiguration } from "@/lib/billing-portal/stripe";
import { createAdminClient } from "@/lib/supabase/server";
import { stripePortalBodySchema } from "../schemas";

const LIVE = new Set(["active", "trialing", "past_due"]);

export async function POST(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Body is optional (Manage-Plan clicks send no body). On any
    // parse/shape error we fall through to the default open-portal
    // flow rather than 400 — clients depend on that legacy behaviour.
    const parsed = stripePortalBodySchema.safeParse(await req.json().catch(() => ({})));
    const action = parsed.success ? (parsed.data.action ?? null) : null;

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
    const sub = (rows ?? []).find((r) => LIVE.has(r.status)) ?? rows?.[0] ?? null;

    if (!sub?.stripe_customer_id) {
      return NextResponse.json({ error: "No subscription found" }, { status: 404 });
    }

    // ── Cancel flow (in-app, avoids Stripe portal entirely) ──
    if (action === "cancel") {
      // Dev sub IDs start with 'sub_dev_' — mark canceled in DB, skip Stripe
      if (sub.stripe_subscription_id?.startsWith("sub_dev")) {
        if (process.env.NODE_ENV === "production") {
          return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });
        }
        const { error } = await supabase
          .from("subscriptions")
          .update({ status: "canceled" })
          .eq("stripe_subscription_id", sub.stripe_subscription_id);
        if (error) throw error;
        return NextResponse.json({ ok: true, mode: "dev" });
      }

      // Real subscription — cancel at period end via Stripe API
      try {
        await stripe.subscriptions.update(sub.stripe_subscription_id, {
          cancel_at_period_end: true,
        });
        // Scheduling cancellation does not end paid access. The verified
        // subscription.deleted webhook marks it canceled at actual expiry.
        return NextResponse.json({ ok: true, mode: "stripe", cancelAtPeriodEnd: true });
      } catch (stripeErr) {
        console.error("[portal] Stripe cancel failed:", stripeErr);
        return NextResponse.json({ error: "Stripe cancel failed" }, { status: 500 });
      }
    }

    // ── Default: open the Stripe Customer Portal ──
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    try {
      const session = await stripe.billingPortal.sessions.create({
        customer: sub.stripe_customer_id,
        return_url: `${appUrl}/billing`,
        configuration: await portalConfiguration(),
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
