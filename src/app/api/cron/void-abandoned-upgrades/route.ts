// ============================================================
// POST /api/cron/void-abandoned-upgrades
//
// Daily. A Practice to Pro upgrade the bank never approved leaves an open invoice once Stripe drops
// its pending swap (about a day later); paid later, it would charge for nothing. The webhook voids
// it when Stripe says the swap expired, and the billing page when the student comes back; this job
// voids whatever those missed (src/lib/portal/upgrade-payment.ts).
//
// Also daily: a Cohort installment plan canceled before every installment was paid is paused once
// the time the family paid for runs out, when no later Stripe event does it (an immediate cancel
// mid-fortnight; src/lib/billing/installments-ended.ts). One job, as Cloudflare's cron triggers are
// few.
//
// Auth: Bearer CRON_SECRET (same pattern as the other crons).
// Schedule: 07:00 UTC daily, set in wrangler.toml and scripts/build/patch-cf-worker.mjs.
// ============================================================

import { NextResponse } from "next/server";
import { withCronInstrumentation } from "@/lib/observability/cron";
import { sweepAbandonedUpgrades } from "@/lib/portal/upgrade-payment";
import { sweepEndedInstallments } from "@/lib/billing/installments-ended";

export const runtime = "nodejs";

export const POST = withCronInstrumentation("void-abandoned-upgrades", async (req: Request) => {
  const expected = `Bearer ${process.env.CRON_SECRET ?? ""}`;
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // each runs even when the other fails; a failure still shows in the job's result
  const [voided, installments] = await Promise.allSettled([
    sweepAbandonedUpgrades(),
    sweepEndedInstallments(),
  ]);
  for (const r of [voided, installments])
    if (r.status === "rejected") console.error("[cron] daily billing step failed:", r.reason);
  const failed = voided.status === "rejected" || installments.status === "rejected";
  return NextResponse.json(
    {
      voided: voided.status === "fulfilled" ? voided.value.length : null,
      installmentPlansRead: installments.status === "fulfilled" ? installments.value : null,
    },
    { status: failed ? 500 : 200 }
  );
});
