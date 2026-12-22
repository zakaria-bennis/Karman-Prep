/*
 * The email the day before a 1:1 session, a class or a saved workshop: one email for all of tomorrow, in
 * the reader's own time zone. A 1:1's goes to the parents too, as its confirmation does. Pure: the
 * database and the email provider come in as `deps` (cron.ts has the real ones). Off unless
 * SESSION_REMINDERS is exactly "on".
 */
import { dayKeyIn, safeTimeZone } from "@/lib/daily-ten/day";
import { addDayKey } from "@/lib/dates/calendar-days";
import { localMinutes } from "@/lib/parent/daily-email-schedule";
import { esc } from "@/lib/parent/esc";

export interface Coming {
  /** "booking:<id>", "class:<id>" or "event:<id>": what the log knows it by. */
  item: string;
  /** "1:1 session with Sam" */
  what: string;
  startsAt: string;
}
/** One session, for one person who is to hear of it. */
export interface Reader {
  userId: string;
  email: string | null;
  timeZone: string | null;
  /** For a parent, the child it is about. */
  child: { id: string; firstName: string | null } | null;
  coming: Coming;
}
export type Reminder = Omit<Reader, "coming"> & { email: string; coming: Coming[] };

/** The hourly job sends from 4 pm to 8 pm where the reader is: an hour it missed is made up in the next. */
const FROM = 16 * 60;
const UNTIL = 20 * 60;
/** Emails in one run, a few database calls each. */
export const BATCH = 150;

export const remindersOn = (env: Record<string, string | undefined>) =>
  env.SESSION_REMINDERS === "on";

/** The emails due now: each reader's sessions tomorrow, by their own calendar, put together. */
export function remindersDue(readers: readonly Reader[], now: Date): Reminder[] {
  const out = new Map<string, Reminder>();
  for (const { coming, email, ...who } of readers) {
    const zone = who.timeZone ?? "";
    const local = localMinutes(now, zone);
    if (!email || local < FROM || local >= UNTIL) continue;
    if (dayKeyIn(new Date(coming.startsAt), zone) !== addDayKey(dayKeyIn(now, zone), 1)) continue;
    const key = `${who.userId}:${who.child?.id ?? ""}`;
    const one = out.get(key) ?? { ...who, email, coming: [] };
    one.coming.push(coming);
    out.set(key, one);
  }
  for (const r of out.values())
    r.coming.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  return [...out.values()];
}

const say = (at: string, zone: string | null, options: Intl.DateTimeFormatOptions) =>
  new Date(at).toLocaleString("en-US", { ...options, timeZone: safeTimeZone(zone) });
/** "4:00 PM CST" */
const time = (at: string, zone: string | null) =>
  say(at, zone, { hour: "numeric", minute: "2-digit", timeZoneName: "short" });

export function reminderSubject(r: Reminder): string {
  const [first, ...more] = r.coming;
  const whose = r.child?.firstName ? `${r.child.firstName}, tomorrow` : "Tomorrow";
  return more.length
    ? `${whose}: ${r.coming.length} sessions, first at ${time(first.startsAt, r.timeZone)}`
    : `${whose} at ${time(first.startsAt, r.timeZone)}: ${first.what}`;
}

/** The same paper, type and button as the daily emails (src/lib/student-email/html.ts). */
export function reminderHtml(r: Reminder, { open, stop }: { open: string; stop: string }): string {
  const day = say(r.coming[0].startsAt, r.timeZone, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const rows = r.coming
    .map(
      (c) =>
        `<tr><td style="padding:12px 0;border-top:1px solid #e7e5e4;font-size:16px;font-weight:600">${esc(c.what)}</td><td align="right" style="padding:12px 0 12px 16px;border-top:1px solid #e7e5e4;font-size:16px;color:#57534e;white-space:nowrap">${esc(time(c.startsAt, r.timeZone))}</td></tr>`
    )
    .join("");
  return `<!doctype html><html><body style="margin:0;background:#f5f5f4;font-family:'Hanken Grotesk',Arial,sans-serif;color:#1c1917">
<div style="max-width:480px;margin:0 auto;padding:40px 24px;background:#ffffff">
<h1 style="margin:0 0 24px;font-family:'Young Serif',Georgia,serif;font-weight:400;font-size:28px;line-height:36px">${r.child?.firstName ? `${esc(r.child.firstName)}, tomorrow` : "Tomorrow"}</h1>
<p style="margin:0 0 16px;font-size:16px;line-height:24px">${esc(day)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 24px">${rows}</table>
<p style="margin:0"><a href="${esc(open)}" style="display:inline-block;padding:12px 24px;background:#1c1917;color:#ffffff;text-decoration:none;border-radius:24px;font-size:16px;line-height:20px;font-weight:600">Open Karman</a></p>
<p style="margin:32px 0 0;font-size:13px;line-height:20px;color:#57534e"><a href="${esc(stop)}" style="color:#57534e">Stop these emails</a></p>
</div></body></html>`;
}

export interface ReminderDeps {
  /** Everything that starts in the next day and a half, for everyone who is to hear of it: without the
   *  people who stopped these emails and the sessions already in the log. */
  coming(now: Date): Promise<Reader[]>;
  /** Writes the email's sessions into the log; gives back the ones that were not there yet. */
  claim(reminder: Reminder): Promise<Coming[]>;
  send(reminder: Reminder): Promise<void>;
  mark(reminder: Reminder, status: "sent" | "failed"): Promise<void>;
  log(message: string, data: Record<string, unknown>): void;
}

export async function runReminders(
  deps: ReminderDeps,
  now: Date = new Date(),
  env: Record<string, string | undefined> = process.env
): Promise<{ on: boolean; sent: number; failed: number }> {
  const result = { on: remindersOn(env), sent: 0, failed: 0 };
  if (!result.on) return result;
  const due = remindersDue(await deps.coming(now), now).slice(0, BATCH);
  for (const one of due) {
    let mine: Reminder | null = null;
    try {
      // claimed before it is sent, so two runs at once cannot both write to them
      const coming = await deps.claim(one);
      if (!coming.length) continue;
      mine = { ...one, coming };
      await deps.send(mine);
      result.sent += 1;
      await deps.mark(mine, "sent");
    } catch (error) {
      result.failed += 1;
      deps.log("[session-reminders] failed", { error: String(error) });
      if (mine) await deps.mark(mine, "failed").catch(() => undefined);
    }
  }
  // counts only: no names, addresses or sessions in the log
  if (due.length) deps.log("[session-reminders] run", { ...result });
  return result;
}
