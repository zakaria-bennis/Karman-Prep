import type { Subject } from "@/data/curriculum";
import { stableHash } from "@/lib/catalog-practice/picker";
import { DEFAULT_TIME_ZONE, dayKeyIn } from "@/lib/daily-ten/day";

export type DailySubject = Extract<Subject, "math" | "reading">;

/** The challenge's day is the Central-time calendar day (the Daily 10's default zone too), the
 *  same for every student, so everyone gets the same two questions and they change at midnight
 *  Central. It was the UTC day until 2026-12-18: that turned over at 6 pm Central, so a student who
 *  answered in the afternoon met a second challenge the same evening (founder, 2026-12-18). */
export const CHALLENGE_TIME_ZONE = DEFAULT_TIME_ZONE;

export function challengeDayKey(asOf: Date): string {
  if (!Number.isFinite(asOf.getTime())) throw new Error("Invalid challenge date");
  return dayKeyIn(asOf, CHALLENGE_TIME_ZONE);
}

/** How long past midnight a Challenge on screen still takes its answers, for its own day, as a Daily 10
 *  finished past midnight counts for its own. A student who met the question before midnight never loses
 *  the answer; a day is still paid once, under its own key. */
export const CHALLENGE_GRACE_MS = 60 * 60_000;

/** Whether an answer to `day`'s Challenge is still taken. */
export const challengeTakes = (day: string, now: Date): boolean =>
  day === challengeDayKey(now) ||
  day === challengeDayKey(new Date(now.getTime() - CHALLENGE_GRACE_MS));

/** Why an answer is refused for good: sending it again never works, the page's words say what does. */
export const CHALLENGE_CLOSED = "This Challenge has closed.";
export const CHALLENGE_REPLACED = "This Challenge question is no longer available.";

function requireDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Invalid challenge date");
}

/**
 * The subject's skills in today's order: the day's domain first, then the other domains.
 *
 * The domains take turns. Days are counted in rounds as long as the subject has domains (four for
 * each section); inside a round every domain leads exactly once, in an order shuffled by a stable
 * hash of (subject, round), so every server agrees. Inside a domain each skill's place is a stable
 * hash of (subject, day, skill). Before 2026-12-18 the skills were ranked with no regard for their
 * domain: 12 of the 20 Reading and Writing skills are grammar (Standard English Conventions), so
 * about 6 challenges in 10 were grammar (9 of the 13 days on record; founder, 2026-12-18).
 */
export function rankDailySkills(
  skills: readonly { id: string; subject: Subject; domainId: string }[],
  subject: DailySubject,
  day: string
): string[] {
  requireDay(day);
  const mine = skills.filter((skill) => skill.subject === subject);
  const domains = [...new Set(mine.map((skill) => skill.domainId))];
  if (!domains.length) return [];
  const dayNumber = Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  const round = Math.floor(dayNumber / domains.length);
  const turn = dayNumber - round * domains.length;
  const place = (id: string) => stableHash(`${subject}:round-${round}:${id}`);
  const shuffled = domains.sort((a, b) => place(a) - place(b) || a.localeCompare(b));
  const order = [...shuffled.slice(turn), ...shuffled.slice(0, turn)];
  const score = (id: string) => stableHash(`${subject}:${day}:${id}`);
  return order.flatMap((domainId) =>
    mine
      .filter((skill) => skill.domainId === domainId)
      .map((skill) => skill.id)
      .sort((a, b) => score(a) - score(b) || a.localeCompare(b))
  );
}

/**
 * Today's question from one skill's hard pool: the lowest stable hash of
 * (subject, day, question). Independent of row order, and a question joining the pool
 * mid-day only changes the choice if it would have ranked first.
 */
export function selectDailyQuestionId(
  questionIds: readonly string[],
  subject: DailySubject,
  day: string
): string | null {
  requireDay(day);
  let best: { id: string; score: number } | null = null;
  for (const id of questionIds) {
    const score = stableHash(`${subject}:${day}:${id}`);
    if (!best || score < best.score || (score === best.score && id < best.id)) best = { id, score };
  }
  return best?.id ?? null;
}
