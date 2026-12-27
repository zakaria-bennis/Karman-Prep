// ============================================================
// POST /api/cron/pause-ended-installments
//
// Daily: a Cohort installment plan canceled before every installment was paid is paused once the
// time the family paid for runs out, when no later Stripe event does it (an immediate cancel
// mid-fortnight; src/lib/billing/installments-ended.ts).
//
// Auth: Bearer CRON_SECRET (same pattern as the other crons).
// Schedule: 07:00 UTC daily, set in wrangler.toml and scripts/build/patch-cf-worker.mjs.
// ============================================================

import { NextResponse } from "next/server";
import { sweepEndedInstallments } from "@/lib/billing/installments-ended";
import { withCronInstrumentation } from "@/lib/observability/cron";

export const runtime = "nodejs";

export const POST = withCronInstrumentation("pause-ended-installments", async (req: Request) => {
  const expected = `Bearer ${process.env.CRON_SECRET ?? ""}`;
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ installmentPlansRead: await sweepEndedInstallments() });
});
