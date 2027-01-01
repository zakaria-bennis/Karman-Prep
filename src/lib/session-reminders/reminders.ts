/*
 * The email the day before a session, a class or a saved workshop: one email for all of tomorrow, in the
 * reader's own time zone. A session's and a class's go to the linked parents too. Pure: the
 * database and the email provider come in as `deps` (cron.ts has the real ones). Off unless
 * SESSION_REMINDERS is exactly "on".
 */
import { dayKeyIn } from "@/lib/daily-ten/day";
import { clockAt, zoneFor } from "@/lib/mail/session-at";
import { addDayKey } from "@/lib/dates/calendar-days";
import { localMinutes } from "@/lib/parent/daily-email-schedule";
import type { Mail } from "@/lib/mail/mail";

export interface Coming {
  /** "booking:<id>", "own:<id>", "class:<id>" (a parent's ends in their child's id) or "event:<id>": what the log knows it by. */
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
/** A run begins no new email after this long: Cloudflare ends the hourly job at 15 minutes. */
export const LIMIT_MS = 10 * 60_000;
/** Nor more than this many: each is three calls, and Cloudflare allows one job 10,000 in all. */
export const MOST = 2_500;
/** Sent side by side, each place no faster than one a second: the email provider takes ten a second from all
 *  of Karman, and refuses the rest. */
const LANES = 5;
const PACE_MS = 1_000;

export const remindersOn = (env: Record<string, string | undefined>) =>
  env.SESSION_REMINDERS === "on";

/** The emails due now: each reader's sessions tomorrow, by their own calendar, put together. */
export function remindersDue(readers: readonly Reader[], now: Date): Reminder[] {
  const out = new Map<string, Reminder>();
  for (const { coming, email, ...who } of readers) {
    const zone = zoneFor(who.timeZone).timeZone;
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
  new Date(at).toLocaleString("en-US", { ...options, timeZone: zoneFor(zone).timeZone });
/** "4:00 PM" */
const time = (at: string, zone: string | null) => clockAt(new Date(at), zone);

export function reminderSubject(r: Reminder): string {
  const [first, ...more] = r.coming;
  const whose = r.child?.firstName ? `${r.child.firstName}, tomorrow` : "Tomorrow";
  return more.length
    ? `${whose}: ${r.coming.length} sessions, first at ${time(first.startsAt, r.timeZone)}`
    : `${whose} at ${time(first.startsAt, r.timeZone)}: ${first.what}`;
}

export function reminderMail(r: Reminder, open: string): Mail {
  const [first] = r.coming;
  const day = say(first.startsAt, r.timeZone, { weekday: "long", month: "long", day: "numeric" });
  return {
    subject: reminderSubject(r),
    peek: r.child ? day : "Bring one question you got wrong and still don't understand.",
    picture: "lake-night",
    title: r.child?.firstName ? `${r.child.firstName}, tomorrow` : "Tomorrow",
    body: [
      ...r.coming.map((c) => ({
        session: { day: time(c.startsAt, r.timeZone), time: c.what, who: day },
      })),
      { button: "Open Karman", href: open },
    ],
  };
}

export interface ReminderDeps {
  /** Everything that starts in the next day and a half, for everyone who is to hear of it: without the
   *  people who stopped these emails and the sessions already in the log. */
  coming(now: Date): Promise<Reader[]>;
  /** Writes the email's sessions into the log; gives back the ones that were not there yet. */
  claim(reminder: Reminder): Promise<Coming[]>;
  send(reminder: Reminder): Promise<void>;
  markSent(reminder: Reminder): Promise<void>;
  /** Takes the email's sessions back out of the log: it was not sent, so the next hour tries again. */
  release(reminder: Reminder): Promise<void>;
  log(message: string, data: Record<string, unknown>): void;
}

export async function runReminders(
  deps: ReminderDeps,
  now: Date = new Date(),
  env: Record<string, string | undefined> = process.env
): Promise<{ on: boolean; sent: number; failed: number; left: number }> {
  /** `left`: due, and not reached in this run. The next hour goes on with them. */
  const result = { on: remindersOn(env), sent: 0, failed: 0, left: 0 };
  if (!result.on) return result;
  const until = Date.now() + LIMIT_MS;
  const hour = (r: Reminder) => localMinutes(now, zoneFor(r.timeZone).timeZone);
  // whose evening ends first goes first: the next hour is too late for them
  const due = remindersDue(await deps.coming(now), now).sort((a, b) => hour(b) - hour(a));
  const most = Math.min(due.length, MOST);
  let next = 0;
  const lane = async () => {
    while (next < most && Date.now() < until) {
      const began = Date.now();
      await remind(deps, due[next++], result);
      const rest = PACE_MS - (Date.now() - began);
      if (next < most && rest > 0) await new Promise((go) => setTimeout(go, rest));
    }
  };
  await Promise.all(Array.from({ length: LANES }, lane));
  result.left = due.length - next;
  // counts only: no names, addresses or sessions in the log
  if (due.length) deps.log("[session-reminders] run", { ...result });
  return result;
}

/** One email. Never throws. */
async function remind(
  deps: ReminderDeps,
  one: Reminder,
  result: { sent: number; failed: number }
): Promise<void> {
  let mine: Reminder | null = null;
  try {
    // claimed before it is sent, so two runs at once cannot both write to them
    const coming = await deps.claim(one);
    if (!coming.length) return;
    mine = { ...one, coming };
    await deps.send(mine);
  } catch (error) {
    result.failed += 1;
    deps.log("[session-reminders] failed", { error: String(error) });
    if (mine) await deps.release(mine).catch(() => undefined);
    return;
  }
  // it went out: nothing after this may give its claim back, or it would go twice
  result.sent += 1;
  await deps
    .markSent(mine)
    .catch((error) => deps.log("[session-reminders] not marked", { error: String(error) }));
}
