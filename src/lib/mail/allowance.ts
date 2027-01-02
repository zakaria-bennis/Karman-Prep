import "server-only";
/*
 * The email provider's free plan sends a fixed number a day, counted from midnight UTC, and refuses the rest. When
 * most of a day's are used, what is left is kept for the emails about signing in, paying and sessions; the others
 * wait for the next day (again.ts, email-queue.ts). The provider says how many are used with every email it takes,
 * and only on the free plan: on a paid one nothing here ever holds an email back.
 */
import { HeldForTomorrow } from "@/lib/integrations/resend/email-queue";
import { untypedAdmin } from "@/lib/school/db";

/** What the free plan sends in a day, and how many of those only the emails that go first may use. */
const FREE_A_DAY = 100;
const KEPT = 30;
export const SHARED = FREE_A_DAY - KEPT;

/** These can wait a day. Every other one goes first, and so do the ones that are wrong by the next day (the evening
 *  before the SAT, the tutor's Sunday list). */
const CAN_WAIT: ReadonlySet<string> = new Set([
  "student/welcome-free",
  "student/level-check-waiting",
  "student/level-check-done",
  "student/homework",
  "student/skill-up",
  "student/exam-done",
  "student/week",
  "student/come-back",
  "student/sat-week",
  "student/scores-out",
  "student/parent-asked",
  "student/chat-waiting",
  "student/announcement",
  "parent/connected",
  "parent/request-declined",
  "parent/guarantee-on",
  "parent/week",
  "parent/exam-done",
  "parent/hours-low",
  "parent/sat-week",
  "parent/scores-out",
  "parent/chat-waiting",
  "tutor/welcome-tutor",
  "tutor/student-joined",
  "tutor/status-due",
  "tutor/student-slipping",
  "tutor/chat-waiting",
]);

const dayOf = (now: Date) => now.toISOString().slice(0, 10);
/** One row of the mail log a day, written when the shared part is used up: every run of every server sees it. */
const keyOf = (now: Date) => `allowance:${dayOf(now)}`;
/** The last day seen used up here, so that a server asks the log no more that day. */
let usedUp = "";

/** How many the provider says are used, from its answer to an email. */
export async function noteUsed(
  headers: Record<string, string> | null | undefined,
  now = new Date()
): Promise<void> {
  const used = Number(headers?.["x-resend-daily-quota"] ?? 0);
  if (!(used >= SHARED) || usedUp === dayOf(now)) return;
  usedUp = dayOf(now);
  const { error } = await untypedAdmin()
    .from("mail_log")
    .upsert(
      { key: keyOf(now), mail: "allowance", user_id: null, status: "sent" },
      { onConflict: "key", ignoreDuplicates: true }
    );
  if (error) console.error("[mail] the day's allowance could not be noted", error.message);
}

/** Whether the emails that can wait may still go today. A count that cannot be read holds nothing back. */
export async function mailRoomToday(now = new Date()): Promise<boolean> {
  if (usedUp === dayOf(now)) return false;
  const { data, error } = await untypedAdmin()
    .from("mail_log")
    .select("key")
    .eq("key", keyOf(now))
    .limit(1);
  if (error || !data?.length) return true;
  usedUp = dayOf(now);
  return false;
}

/** Throws when this one should wait for tomorrow. */
export async function mayGo(id: string): Promise<void> {
  if (CAN_WAIT.has(id) && !(await mailRoomToday())) throw new HeldForTomorrow();
}
