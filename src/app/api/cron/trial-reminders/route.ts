// ============================================================
// POST /api/cron/trial-reminders
//
// Every hour: emails each student whose free trial's first payment is within the next day, once
// (src/lib/billing/trial-reminder.ts). The payment page promises this reminder.
//
// Auth: Bearer CRON_SECRET (same pattern as the other crons).
// Schedule: "0 * * * *" in wrangler.toml, dispatched by scripts/build/patch-cf-worker.mjs.
// ============================================================

import { NextResponse } from "next/server";
import { sendTrialReminders } from "@/lib/billing/trial-reminder";
import { withCronInstrumentation } from "@/lib/observability/cron";

export const runtime = "nodejs";

export const POST = withCronInstrumentation("trial-reminders", async (req: Request) => {
  const expected = `Bearer ${process.env.CRON_SECRET ?? ""}`;
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ sent: await sendTrialReminders() });
});
