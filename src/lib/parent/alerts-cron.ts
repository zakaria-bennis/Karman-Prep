import "server-only";
/*
 * The real pieces for the parent alert run (./alerts-run.ts), called from the cron in
 * src/app/api/cron/retry-failed-emails. Sending is OFF unless PARENT_ALERTS=on; in a dry run
 * nothing here writes to the database or loads the email client. Never throws.
 */
import { sendMail } from "@/lib/mail/send";
import { untypedAdmin } from "@/lib/school/db";
import { loadLinks } from "./daily-email-cron";
import { readAlertPrefs } from "./messages";
import { timedEnv } from "@/lib/mail/timed";
import { runParentAlerts, type AlertDeps, type AlertRunResult } from "./alerts-run";
import { loadChildWeek } from "./server";

const deps: AlertDeps = {
  loadLinks,
  loadPrefs: (id) => readAlertPrefs(id),
  async loadFacts(link, now) {
    const week = await loadChildWeek(link.student, now);
    return {
      lateHomework: week.homework.open.filter((h) => h.late),
      missedSessions: week.past
        .filter((s) => s.status === "no_show")
        .map((s) => ({ id: s.id, kind: s.kind, startsAt: s.startsAt })),
    };
  },
  async claim(link, key) {
    const { error } = await untypedAdmin().from("parent_alert_log").insert({
      parent_user_id: link.parentUserId,
      student_user_id: link.student.id,
      alert_key: key,
    });
    if (!error) return true;
    if (error.code === "23505") return false;
    throw error;
  },
  async send(link, alert) {
    if (!(await sendMail(link.parentEmail ?? "", alert.mail))) throw new Error("email is off");
  },
  async markSent(link, key, ok) {
    await untypedAdmin()
      .from("parent_alert_log")
      .update({ status: ok ? "sent" : "failed" })
      .eq("parent_user_id", link.parentUserId)
      .eq("student_user_id", link.student.id)
      .eq("alert_key", key);
  },
  log: (message, data) => console.info(message, data),
};

/** One run of the parent alerts, now. Never throws. */
export async function runParentAlertsNow(now: Date = new Date()): Promise<AlertRunResult | null> {
  try {
    return await runParentAlerts(deps, now, await timedEnv());
  } catch (error) {
    console.error("[parent-alerts] run failed", error);
    return null;
  }
}
