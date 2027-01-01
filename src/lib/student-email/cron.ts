import "server-only";
/*
 * The real pieces of the student's daily email (run.ts), called from the every-2-minutes cron. Off, and
 * nothing is read or written, unless STUDENT_DAILY_EMAIL=on. Never throws.
 */
import { appUrl } from "@/lib/billing-portal/stripe";
import { readAll } from "@/lib/db/read-all";
import { stopHeaders, stopLink } from "@/lib/email-stop/link";
import { loadPortalData } from "@/lib/portal/load";
import { untypedAdmin } from "@/lib/school/db";
import { readMoves } from "@/lib/skills/moves-server";
import { studentContextFor } from "@/lib/student/context";
import { dayKey } from "@/lib/student/streak";
import { studentHtml, studentSubject } from "./html";
import { quietSince, studentEmail } from "./model";
import { mailRoomToday } from "@/lib/mail/allowance";
import { timedEnv } from "@/lib/mail/timed";
import { runStudentEmails, type StudentEmailDeps, type StudentEmailResult } from "./run";

type User = { clerk_id: string; email: string | null; time_zone: string | null };
type Id = { student_user_id: string };

export const studentEmailDeps: StudentEmailDeps = {
  async waiting(now) {
    const db = untypedAdmin();
    const today = dayKey(now.getTime());
    // the plan keeps a day's list each time the student opens the portal, so its days are their visits
    const [visits, stopped, seen] = await Promise.all([
      readAll<{ user_id: string; user: User | User[] | null }>((from, to) =>
        db
          .from("study_plan_days")
          .select("user_id, user:users!inner (clerk_id, email, time_zone)")
          .gte("day", quietSince(today))
          .order("user_id")
          .order("day")
          .range(from, to)
      ),
      readAll<Id>((from, to) =>
        db
          .from("student_email_settings")
          .select("student_user_id")
          .eq("daily_email", false)
          .order("student_user_id")
          .range(from, to)
      ),
      readAll<Id>((from, to) =>
        db
          .from("student_daily_email_log")
          .select("student_user_id")
          .eq("day", today)
          .order("student_user_id")
          .range(from, to)
      ),
    ]);
    const out = new Set([...stopped, ...seen].map((r) => r.student_user_id));
    const students = new Map(
      visits.flatMap((v) => {
        const user = Array.isArray(v.user) ? v.user[0] : v.user;
        if (!user || out.has(v.user_id)) return [];
        const { clerk_id: clerkId, email, time_zone: timeZone } = user;
        return [[v.user_id, { userId: v.user_id, clerkId, email, timeZone }] as const];
      })
    );
    return [...students.values()];
  },
  async claim(student, now) {
    // tells of today only, so it does not wait for tomorrow: tomorrow has its own
    if (!(await mailRoomToday(now))) return false;
    const { error } = await untypedAdmin()
      .from("student_daily_email_log")
      .insert({ student_user_id: student.userId, day: dayKey(now.getTime()) });
    if (!error) return true;
    if (error.code === "23505") return false;
    throw error;
  },
  async read(student, now) {
    const ctx = await studentContextFor(student.clerkId);
    // never a school's student, whose teacher sets the day (founder has not asked for it), and
    // only a student with their own plan: a class's or a tutor's homework is not this email's, and when
    // it cannot be read whether they have one, nothing is sent
    if (ctx?.taughtUnread) throw new Error("who teaches this student could not be read");
    if (!ctx || (ctx.hasTutor && !ctx.ownPlan) || ctx.inSchool) return "plan";
    const [data, runs] = await Promise.all([
      loadPortalData(ctx, undefined, { sittings: "none" }),
      readMoves(untypedAdmin(), student.clerkId),
    ]);
    return studentEmail(data, data.student.today ?? dayKey(now.getTime()), runs);
  },
  async send(student, email) {
    const { FROM, resend } = await import("@/lib/integrations/resend/client");
    const stop = stopLink(
      appUrl(),
      "student-daily",
      student.userId,
      process.env.CRON_SECRET as string
    );
    const { error } = await resend.emails.send({
      from: FROM,
      to: student.email as string,
      subject: studentSubject(email),
      html: studentHtml(email, { today: `${appUrl()}/dashboard/student?page=homework`, stop }),
      headers: stopHeaders(stop),
    });
    if (error) throw new Error(error.message);
  },
  async mark(student, now, status) {
    const { error } = await untypedAdmin()
      .from("student_daily_email_log")
      .update({ status })
      .eq("student_user_id", student.userId)
      .eq("day", dayKey(now.getTime()));
    if (error) throw error;
  },
  log: (message, data) => console.info(message, data),
};

export async function runStudentEmailsNow(
  now: Date = new Date()
): Promise<StudentEmailResult | null> {
  try {
    return await runStudentEmails(studentEmailDeps, now, await timedEnv());
  } catch (error) {
    console.error("[student-email] run failed", error);
    return null;
  }
}
