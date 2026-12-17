// ============================================================
// POST /api/cron/void-abandoned-upgrades
//
// Daily. A Practice to Pro upgrade the bank never approved leaves an open invoice once Stripe drops
// its pending swap (about a day later); paid later, it would charge for nothing. The webhook voids
// it when Stripe says the swap expired, and the billing page when the student comes back; this job
// voids whatever those missed (src/lib/portal/upgrade-payment.ts).
//
// Auth: Bearer CRON_SECRET (same pattern as the other crons).
// Schedule: 07:00 UTC daily, set in wrangler.toml and scripts/build/patch-cf-worker.mjs.
// ============================================================

import { NextResponse } from "next/server";
import { withCronInstrumentation } from "@/lib/observability/cron";
import { sweepAbandonedUpgrades } from "@/lib/portal/upgrade-payment";

export const runtime = "nodejs";

export const POST = withCronInstrumentation("void-abandoned-upgrades", async (req: Request) => {
  const expected = `Bearer ${process.env.CRON_SECRET ?? ""}`;
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const voided = await sweepAbandonedUpgrades();
  return NextResponse.json({ voided: voided.length });
});
