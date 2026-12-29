// ============================================================
// POST /api/cron/pause-ended-installments
//
// Daily: a Cohort installment plan canceled before every installment was paid is paused once the
// time the family paid for runs out, when no later Stripe event does it (an immediate cancel
// mid-fortnight; src/lib/billing/installments-ended.ts). Then every Cohort seat held with the deposit:
// a Pro plan ends the day the seat opens (src/lib/checkout/pro-until-cohort.ts).
//
// Auth: Bearer CRON_SECRET (same pattern as the other crons).
// Schedule: 07:00 UTC daily, set in wrangler.toml and scripts/build/patch-cf-worker.mjs.
// ============================================================

import { NextResponse } from "next/server";
import { sweepEndedInstallments } from "@/lib/billing/installments-ended";
import { sweepDeposits } from "@/lib/checkout/pro-until-cohort";
import { withCronInstrumentation } from "@/lib/observability/cron";
import { fromOurCron } from "@/lib/security/cron-secret";

export const runtime = "nodejs";

export const POST = withCronInstrumentation("pause-ended-installments", async (req: Request) => {
  if (!fromOurCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const installmentPlansRead = await sweepEndedInstallments();
  return NextResponse.json({ installmentPlansRead, depositSeatsRead: await sweepDeposits() });
});
