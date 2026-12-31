// ============================================================
// POST /api/cron/trial-reminders
//
// Every hour: emails each student whose free trial's first payment is within the next day, once
// (src/lib/billing/trial-reminder.ts). The payment page promises this reminder. Then the email the day
// before a 1:1 session, a class or a workshop (src/lib/session-reminders), off unless
// SESSION_REMINDERS=on. Then the transcripts of sessions that ended, from each tutor's connected Zoom
// (src/lib/tutor-portal/zoom-hour.ts), and then whether each such Zoom is still set up as it must be, every six
// hours. And any email about a called-off workshop that was refused the
// first time (src/lib/workshops/called-off.ts), or about a class day that was moved or called off
// (src/lib/classes/tell.ts), and any alert to the founder that was not sent
// (src/lib/billing/alerts.ts). And the notice a week before a longer Pro plan renews or ends
// (src/lib/billing/renewal-notice.ts). And Private hours a student took whose last steps did not go through
// (src/lib/private-orders/join.ts).
//
// Auth: Bearer CRON_SECRET (same pattern as the other crons).
// Schedule: "0 * * * *" in wrangler.toml, dispatched by scripts/build/patch-cf-worker.mjs.
// ============================================================

import { NextResponse } from "next/server";
import { sendWaitingAlerts } from "@/lib/billing/alerts";
import { sendRenewalNotices } from "@/lib/billing/renewal-notice";
import { sendTrialReminders } from "@/lib/billing/trial-reminder";
import { runRemindersNow } from "@/lib/session-reminders/cron";
import { withCronInstrumentation } from "@/lib/observability/cron";
import { finishJoins } from "@/lib/private-orders/join";
import { fromOurCron } from "@/lib/security/cron-secret";
import { zoomHour } from "@/lib/tutor-portal/zoom-hour";
import { tellAllClassNews } from "@/lib/classes/tell";
import { tellAllCalledOff } from "@/lib/workshops/called-off";

export const runtime = "nodejs";

export const POST = withCronInstrumentation("trial-reminders", async (req: Request) => {
  if (!fromOurCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // none of these throws, and all are seen through even when the trial reminders fail
  const others = Promise.all([
    runRemindersNow(),
    zoomHour(),
    tellAllCalledOff(),
    tellAllClassNews(),
    sendWaitingAlerts(),
    sendRenewalNotices(),
    finishJoins(),
  ]);
  const sent = await sendTrialReminders().finally(() => others);
  const [sessions, zoom, calledOff, classes, alerts, renewals, hours] = await others;
  return NextResponse.json({
    sent,
    sessions,
    calledOff,
    classes,
    alerts,
    renewals,
    hours,
    ...zoom,
  });
});
