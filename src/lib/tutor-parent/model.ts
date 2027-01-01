// A parent and the student's tutor, in one private conversation a parent and student (founder, 2026-12-30).
// Pure rules, unit-tested; the database is in ./server.ts.
import { z } from "zod";
import { isAboutPayment } from "./payment-words";

/** The team, wherever a family reads its name: never "Karman" alone, as if it were a person. */
export const SUPPORT = "Karman support";

export type LineKind = "message" | "miss_class" | "status";

export interface TutorParentLine {
  id: string;
  from: "parent" | "tutor";
  /** The tutor's first name: a student's earlier tutor stays named on their own words. */
  who: string | null;
  kind: LineKind;
  sessionStartsAt: string | null;
  body: string;
  at: string;
  readAt: string | null;
}

/** One parent of one student, in the tutor's Chat. */
export interface TutorFamily {
  parentId: string;
  parent: string;
  studentId: string;
  /** The student's first name, or the whole name where two on the list share it. */
  student: string;
  last: string | null;
  lastMine: boolean;
  at: string | null;
  unread: number;
  /** The first message the tutor has not answered, or null. */
  waitingSince: string | null;
}

export interface Row {
  author_role: "parent" | "tutor";
  kind: LineKind;
  created_at: string;
  settled_at: string | null;
}

const HOUR = 3_600_000;
/** An unanswered parent is a task on the tutor's Today after this long. */
export const ANSWER_WITHIN = 24 * HOUR;

/** When the first message still waiting for the tutor was written. A status after a session answers nothing;
 *  neither does a message the tutor said needs no answer wait. Rows in any order. */
export function waitingSince(rows: readonly Row[]): string | null {
  const answered = rows
    .filter((r) => r.author_role === "tutor" && r.kind !== "status")
    .reduce((t, r) => (r.created_at > t ? r.created_at : t), "");
  return rows
    .filter((r) => r.author_role === "parent" && !r.settled_at && r.created_at > answered)
    .reduce<string | null>((t, r) => (t === null || r.created_at < t ? r.created_at : t), null);
}

export const isOverdue = (since: string | null, now: number) =>
  since !== null && now - Date.parse(since) >= ANSWER_WITHIN;

/** Whether Karman support is shown this message: it is about a payment, or it goes on, within an hour, from
 *  one that was ("Can you fix that?"). `before` is the parent's message before it. */
export const copyToSupport = (
  body: string,
  before: { created_at: string; support_at: string | null } | null,
  now: number
): boolean =>
  isAboutPayment(body) || (!!before?.support_at && now - Date.parse(before.created_at) < HOUR);

/** The most one person may send: enough for any real conversation, too few to flood someone. */
export const SPEED = {
  parent: { tenMinutes: 10, day: 60 },
  tutor: { tenMinutes: 40, day: 400 },
} as const;
export const TOO_FAST = "That's a lot of messages at once. Wait a few minutes, then send it again.";

/** `sent`: when this person's messages of the last day were written. */
export function tooFast(who: keyof typeof SPEED, sent: readonly string[], now: number): boolean {
  const recent = sent.filter((at) => now - Date.parse(at) < 10 * 60_000).length;
  return recent >= SPEED[who].tenMinutes || sent.length >= SPEED[who].day;
}

/** The same words sent twice within a minute are one message pressed twice, unless the other side wrote in
 *  between. `newest` is the conversation's last message, whoever wrote it. */
export const isTwice = (
  body: string,
  who: Row["author_role"],
  newest: (Pick<Row, "author_role" | "created_at"> & { body: string }) | null,
  now: number
) =>
  newest?.author_role === who &&
  newest.body === body &&
  now - Date.parse(newest.created_at) < 60_000;

export const chatOf = z.object({ parentId: z.string().uuid(), studentId: z.string().uuid() });
export type ChatOf = z.output<typeof chatOf>;
export const tutorSays = chatOf.extend({
  body: z
    .string()
    .transform((s) => s.replace(/\r\n/g, "\n").trim())
    .pipe(
      z.string().min(1, "Write a short message first.").max(4000, "Keep it under 4,000 characters.")
    ),
});
