// ============================================================
// POST /api/cron/trial-reminders
//
// Every hour: emails each student whose free trial's first payment is within the next day, once
// (src/lib/billing/trial-reminder.ts). The payment page promises this reminder. Then the email the day
// before a 1:1 session, a class or a workshop (src/lib/session-reminders), off unless
// SESSION_REMINDERS=on. And any email about a called-off workshop that was refused the first time
// (src/lib/workshops/called-off.ts).
//
// Auth: Bearer CRON_SECRET (same pattern as the other crons).
// Schedule: "0 * * * *" in wrangler.toml, dispatched by scripts/build/patch-cf-worker.mjs.
// ============================================================

import { NextResponse } from "next/server";
import { sendTrialReminders } from "@/lib/billing/trial-reminder";
import { runRemindersNow } from "@/lib/session-reminders/cron";
import { withCronInstrumentation } from "@/lib/observability/cron";
import { fromOurCron } from "@/lib/security/cron-secret";
import { tellAllCalledOff } from "@/lib/workshops/called-off";

export const runtime = "nodejs";

export const POST = withCronInstrumentation("trial-reminders", async (req: Request) => {
  if (!fromOurCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // neither throws, and both are seen through even when the trial reminders fail
  const others = Promise.all([runRemindersNow(), tellAllCalledOff()]);
  const sent = await sendTrialReminders().finally(() => others);
  const [sessions, calledOff] = await others;
  return NextResponse.json({ sent, sessions, calledOff });
});
