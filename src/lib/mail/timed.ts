import "server-only";
/*
 * The four emails that go out by the clock, with their switches in Admin, Emails beside the others. The founder's
 * press is a row of mail_switches and wins; with no row yet, the server's own setting decides, as it always did.
 */
import { untypedAdmin } from "@/lib/school/db";

export const TIMED = {
  "timed/student-daily": {
    setting: "STUDENT_DAILY_EMAIL",
    to: "student",
    name: "Daily email",
    note: "4 PM, on study days",
  },
  "timed/session-reminder": {
    setting: "SESSION_REMINDERS",
    to: "student",
    name: "The day before a session",
    note: "To the student and their parents",
  },
  "timed/parent-daily": {
    setting: "DAILY_PARENT_EMAIL",
    to: "parent",
    name: "Daily email",
    note: "At the time they chose, on study days",
  },
  "timed/parent-alerts": {
    setting: "PARENT_ALERTS",
    to: "parent",
    name: "Homework late, session missed",
    note: "Within the hour",
  },
} as const;

export type TimedId = keyof typeof TIMED;
export const TIMED_IDS = Object.keys(TIMED) as TimedId[];
export const isTimedId = (id: string): id is TimedId => id in TIMED;

type Env = Record<string, string | undefined>;

/** Which are on. A failed read throws: a switch is never guessed. */
export async function timedOn(env: Env = process.env): Promise<Record<TimedId, boolean>> {
  const { data, error } = await untypedAdmin()
    .from("mail_switches")
    .select("mail, is_on")
    .in("mail", TIMED_IDS);
  if (error) throw new Error(`timed emails: ${error.message}`);
  const said = new Map(
    ((data ?? []) as { mail: string; is_on: boolean }[]).map((r) => [r.mail, r.is_on])
  );
  return Object.fromEntries(
    TIMED_IDS.map((id) => [id, said.get(id) ?? env[TIMED[id].setting] === "on"])
  ) as Record<TimedId, boolean>;
}

/** The settings a run reads, with the founder's switches laid over them. When they cannot be read the run
 *  throws and sends nothing: the next one tries again. */
export async function timedEnv(env: Env = process.env): Promise<Env> {
  const on = await timedOn(env);
  return {
    ...env,
    ...Object.fromEntries(TIMED_IDS.map((id) => [TIMED[id].setting, on[id] ? "on" : "off"])),
  };
}
