/*
 * One run of the student's daily email. Pure: the database and the email provider come in as `deps`
 * (cron.ts has the real ones). A student is claimed for the day before anything is built, so two runs at
 * once cannot write to them twice, and a day with nothing to say is not looked at again.
 */
import { atOnce } from "@/lib/mail/at-once";
import type { NoEmail, StudentEmail } from "./model";
import { AT_ONCE, BATCH, LIMIT_MS, isStudentTime, studentEmailOn } from "./schedule";

export interface EmailStudent {
  userId: string;
  clerkId: string;
  email: string | null;
  timeZone: string | null;
}
export interface StudentEmailDeps {
  /** Students with a study plan who opened the portal in the last week, have not stopped the email, and
   *  have no row in today's log. */
  waiting(now: Date): Promise<EmailStudent[]>;
  claim(student: EmailStudent, now: Date): Promise<boolean>;
  read(student: EmailStudent, now: Date): Promise<StudentEmail | NoEmail>;
  send(student: EmailStudent, email: StudentEmail): Promise<void>;
  mark(student: EmailStudent, now: Date, status: "sent" | "skipped" | "failed"): Promise<void>;
  log(message: string, data: Record<string, unknown>): void;
}
export interface StudentEmailResult {
  on: boolean;
  sent: number;
  skipped: number;
  failed: number;
}

export async function runStudentEmails(
  deps: StudentEmailDeps,
  now: Date = new Date(),
  env: Record<string, string | undefined> = process.env
): Promise<StudentEmailResult> {
  const result = { on: studentEmailOn(env), sent: 0, skipped: 0, failed: 0 };
  if (!result.on) return result;
  const due = (await deps.waiting(now))
    .filter((s) => s.email && isStudentTime(now, s.timeZone))
    .slice(0, BATCH);
  const until = Date.now() + LIMIT_MS;
  await atOnce(due, AT_ONCE, async (student) => {
    if (Date.now() > until) return;
    try {
      if (!(await deps.claim(student, now))) return;
    } catch (error) {
      result.failed += 1;
      deps.log("[student-email] could not claim", { error: String(error) });
      return;
    }
    try {
      const email = await deps.read(student, now);
      if (typeof email === "string") {
        await deps.mark(student, now, "skipped");
        result.skipped += 1;
        return;
      }
      await deps.send(student, email);
      result.sent += 1;
      await deps.mark(student, now, "sent");
    } catch (error) {
      result.failed += 1;
      deps.log("[student-email] failed", { error: String(error) });
      await deps.mark(student, now, "failed").catch(() => undefined);
    }
  });
  // counts only: no names, addresses or work in the log
  if (due.length) deps.log("[student-email] run", { ...result });
  return result;
}
