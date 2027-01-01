/*
 * The daily parent email run, for the every-2-minutes cron. Pure orchestration: the database and
 * the email provider come in as `deps` (./daily-email-cron.ts supplies the real ones), so the
 * dry-run default is tested without either.
 *
 * Each run takes the next families whose chosen local hour has come and who have no report yet today,
 * up to two hours after that hour (public.parent_reports_due). The database notes them in the same step,
 * so two runs never take the same one, and a run that stopped in the middle has its families taken up
 * again. Of those, a family gets its email, built from the same report the portal shows,
 *   1. when the student's plan includes the daily report (Cohort, Private, Pro)
 *   2. and it is a study day, for one who follows their own plan.
 * All this ONLY when DAILY_PARENT_EMAIL is exactly "on". Otherwise it is a dry run that counts who is
 * waiting, reads no report and writes nothing.
 */
import { atOnce } from "@/lib/mail/at-once";
import { dailyEmailMode } from "./daily-email-schedule";

/** Each one reads a whole portal: a run takes a few at a time, this many in all, and no more after this long. */
export const BATCH = 100;
export const AT_ONCE = 5;
export const LIMIT_MS = 25_000;

export interface DailyEmailLink {
  parentUserId: string;
  parentEmail: string | null;
  parentFirstName: string | null;
  parentTimeZone: string | null;
  student: {
    id: string;
    clerkId: string;
    firstName: string;
    name: string;
    timeZone?: string | null;
  };
}

export interface BuiltDailyEmail {
  to: string;
  subject: string;
  html: string;
  headers: Record<string, string>;
  /** YYYY-MM-DD in the parent's zone: the day the email is about. */
  day: string;
}

/** A family taken for its report of `day` (YYYY-MM-DD in the parent's zone). */
export type DueFamily = DailyEmailLink & { day: string };

export interface DailyEmailDeps {
  /** How many wait, and the next `most` of them, noted as taken; none are taken when `most` is 0. */
  takeDue(now: Date, most: number): Promise<{ waiting: number; families: DueFamily[] }>;
  /** Throws when the plan can not be read: the family is then tried again. */
  hasDailyReport(link: DailyEmailLink): Promise<boolean>;
  /** False on a day off in the child's own study plan (founder, 2026-12-22: study days only). */
  isStudyDay(link: DailyEmailLink, now: Date): Promise<boolean>;
  build(link: DailyEmailLink, now: Date): Promise<BuiltDailyEmail>;
  /** The provider sends one email for one key, however often it is asked. */
  send(email: BuiltDailyEmail, key: string): Promise<void>;
  mark(family: DueFamily, status: "sent" | "skipped" | "failed"): Promise<void>;
  log(message: string, data: Record<string, unknown>): void;
}

export interface DailyEmailRunResult {
  mode: "send" | "dry-run";
  /** Families whose hour had come and who had no report yet, before this run. */
  waiting: number;
  sent: number;
  /** No daily report in the plan, or a day off. */
  skipped: number;
  failed: number;
}

export async function runDailyParentEmails(
  deps: DailyEmailDeps,
  now: Date = new Date(),
  env: Record<string, string | undefined> = process.env
): Promise<DailyEmailRunResult> {
  const mode = dailyEmailMode(env);
  const result: DailyEmailRunResult = { mode, waiting: 0, sent: 0, skipped: 0, failed: 0 };
  const until = Date.now() + LIMIT_MS;
  const write = async (family: DueFamily) => {
    try {
      if (!(await deps.hasDailyReport(family)) || !(await deps.isStudyDay(family, now))) {
        await deps.mark(family, "skipped");
        result.skipped += 1;
        return;
      }
      const email = await deps.build(family, now);
      await deps.send(
        email,
        `parent-daily/${family.day}/${family.parentUserId}/${family.student.id}`
      );
      result.sent += 1;
      await deps.mark(family, "sent");
    } catch (error) {
      result.failed += 1;
      deps.log("[parent-daily-email] failed", { error: String(error) });
      await deps.mark(family, "failed").catch(() => undefined);
    }
  };
  for (let done = 0; done < BATCH && Date.now() < until; ) {
    const { waiting, families } = await deps.takeDue(now, mode === "send" ? AT_ONCE * 2 : 0);
    result.waiting ||= waiting;
    if (!families.length) break;
    done += families.length;
    await atOnce(families, AT_ONCE, write);
  }
  // Counts only: no addresses, names or report contents in the log.
  if (result.waiting) deps.log(`[parent-daily-email] ${mode}`, { ...result });
  return result;
}
