import "server-only";
/*
 * The real pieces for the daily parent email run (./daily-email-run.ts), called from the
 * every-2-minutes cron (src/app/api/cron/retry-failed-emails). Sending is OFF unless
 * DAILY_PARENT_EMAIL=on; in a dry run nothing here writes to the database or loads the email
 * client. Never throws: a failure is logged and the cron carries on.
 */
import { dayStart } from "@/lib/dates/calendar-days";
import { dayKeyIn } from "@/lib/daily-ten/day";
import { stopHeaders, stopLink } from "@/lib/email-stop/link";
import { getPlan } from "@/lib/plans";
import { readStudyChoice } from "@/lib/portal/study-choice";
import { studentSettings } from "@/lib/portal/student-settings";
import { studyChoice } from "@/lib/study-plan/student";
import { appUrl } from "@/lib/billing-portal/stripe";
import { untypedAdmin } from "@/lib/school/db";
import { readAll } from "@/lib/db/read-all";
import { loadPortalData } from "@/lib/portal/load";
import { readMoves } from "@/lib/skills/moves-server";
import { studentContextFor } from "@/lib/student/context";
import { dayKey } from "@/lib/student/streak";
import { dailyEmail, dailyHtml, dailySubject, type DailyEmail } from "./daily-email";
import { timedEnv } from "@/lib/mail/timed";
import {
  runDailyParentEmails,
  type DailyEmailDeps,
  type DailyEmailLink,
  type DailyEmailRunResult,
} from "./daily-email-run";
import { childHasDailyReport, loadDailyReport } from "./daily-report";
import type { Child } from "./server";

type User = {
  id: string;
  clerk_id: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  time_zone: string | null;
};
type One<T> = T | T[] | null;
const pick = <T>(v: One<T>): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
const USER_COLUMNS = "id, clerk_id, email, first_name, last_name, time_zone";

function linkOf(
  parent: Pick<User, "id" | "email" | "first_name" | "time_zone">,
  student: Omit<User, "email">
): DailyEmailLink {
  const name = [student.first_name, student.last_name].filter(Boolean).join(" ") || "Your student";
  return {
    parentUserId: parent.id,
    parentEmail: parent.email,
    parentFirstName: parent.first_name,
    parentTimeZone: parent.time_zone,
    student: {
      id: student.id,
      clerkId: student.clerk_id,
      // "Your student" whole, never its first word
      firstName: student.first_name || student.last_name || name,
      name,
      timeZone: student.time_zone,
    },
  };
}

export async function loadLinks(): Promise<DailyEmailLink[]> {
  // every link, a page at a time: one read stops at 1,000 rows, so past 1,000 families some would
  // never get the email (data audit, 2026-12-04). A failed page throws, as the single read did.
  const data = await readAll<{ parent: One<User>; student: One<User> }>((from, to) =>
    untypedAdmin()
      .from("parent_student_links")
      .select(
        `parent:users!parent_student_links_parent_user_id_fkey (${USER_COLUMNS}), student:users!parent_student_links_student_user_id_fkey (${USER_COLUMNS})`
      )
      .order("parent_user_id")
      .order("student_user_id")
      .range(from, to)
  );
  return data.flatMap((row) => {
    const parent = pick(row.parent);
    const student = pick(row.student);
    if (!parent || !student) return [];
    return [linkOf(parent, student)];
  });
}

/** The day as the email tells it. A day that only half loaded throws: the email would be wrong. */
export async function loadDailyEmail(
  parentUserId: string,
  student: Child,
  now: Date
): Promise<{ email: DailyEmail; day: string }> {
  const ctx = await studentContextFor(student.clerkId);
  if (!ctx) throw new Error("the student could not be read");
  const [data, moves, { report }] = await Promise.all([
    loadPortalData(ctx, undefined, { sittings: "none" }),
    readMoves(untypedAdmin(), student.clerkId),
    loadDailyReport(parentUserId, student, undefined, now),
  ]);
  if (data.unread?.length || !data.homework || data.homework.failed)
    throw new Error("part of the day could not be read");
  const today = data.student.today ?? dayKey(now.getTime());
  const email = dailyEmail(student.firstName, data, report, moves, today);
  return { email, day: report.day };
}

type Waiting = {
  day: string;
  parent_id: string;
  email: string;
  first_name: string | null;
  time_zone: string | null;
  student: Omit<User, "email">;
};

const deps: DailyEmailDeps = {
  async takeDue(now, most) {
    const { data, error } = await untypedAdmin().rpc("parent_reports_due", {
      p_now: now.toISOString(),
      p_most: most,
      p_take: most > 0,
    });
    if (error) throw error;
    const row = ((data ?? []) as { waiting: number; families: Waiting[] }[])[0];
    const families = (row?.families ?? []).map((f) => ({
      day: f.day,
      ...linkOf({ ...f, id: f.parent_id }, f.student),
    }));
    return { waiting: Number(row?.waiting ?? 0), families };
  },
  async hasDailyReport(link) {
    // a plan that can not be read throws here, and the family is tried again: below it would count as none
    await getPlan(link.student.clerkId);
    return childHasDailyReport(link.student);
  },
  async isStudyDay(link, now) {
    const { planIds } = await getPlan(link.student.clerkId);
    // a class or a tutor sets the days, so every day counts
    if (!planIds.includes("pro") || planIds.some((id) => id !== "pro" && id !== "free"))
      return true;
    const settings = await studentSettings(link.student.clerkId);
    const { studyDays } = studyChoice(readStudyChoice(settings?.prefs));
    return studyDays.includes(dayStart(dayKeyIn(now, link.parentTimeZone ?? "")).getDay());
  },
  async build(link, now) {
    const { email, day } = await loadDailyEmail(link.parentUserId, link.student, now);
    const stop = stopLink(
      appUrl(),
      "parent-daily",
      link.parentUserId,
      process.env.CRON_SECRET as string
    );
    const home = `${appUrl()}/dashboard/parent?child=${link.student.id}`;
    return {
      headers: stopHeaders(stop),
      to: link.parentEmail ?? "",
      subject: dailySubject(email),
      // the day the email describes, so a link opened the next morning still shows that day
      html: dailyHtml(email, { day: `${home}&page=day&day=${day}`, stop }),
      day,
    };
  },
  async send(email, key) {
    // Loaded only on a real send: the client refuses to start without a key.
    const { FROM, resend } = await import("@/lib/integrations/resend/client");
    const { error } = await resend.emails.send(
      {
        from: FROM,
        to: email.to,
        subject: email.subject,
        html: email.html,
        headers: email.headers,
      },
      { idempotencyKey: key }
    );
    // this family's email for the day went out before, with words from a few minutes earlier
    if (error && error.name !== "invalid_idempotent_request") throw new Error(error.message);
  },
  async mark(family, status) {
    const { error } = await untypedAdmin()
      .from("parent_daily_email_log")
      .update({ status })
      .eq("parent_user_id", family.parentUserId)
      .eq("student_user_id", family.student.id)
      .eq("report_day", family.day);
    if (error) throw error;
  },
  log: (message, data) => console.info(message, data),
};

/** One run of the daily parent email, now. Never throws. */
export async function runDailyParentEmailsNow(
  now: Date = new Date()
): Promise<DailyEmailRunResult | null> {
  try {
    return await runDailyParentEmails(deps, now, await timedEnv());
  } catch (error) {
    console.error("[parent-daily-email] run failed", error);
    return null;
  }
}
