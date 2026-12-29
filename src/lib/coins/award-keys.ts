// The award keys that are per day or per skill, not per run. `award_key` is the primary key of both award tables
// (student_coin_awards, student_point_awards), shared by every student, so a day key must name the
// student: before 2026-12-03 these three did not, and only the first student each day was paid.
//
// `oldKey` is the shape written before that fix. A student who already holds today's old-shape row
// must not be paid again under the new key on the day it ships, so bankCoins checks it (one read);
// once that day has passed no old-shape key can match today, and the check can be deleted.

import { currentSkillId } from "@/lib/skills/ids72";

export type DayKey = { key: string; oldKey: string };

/** The challenge's coins: once a day per student. */
export const challengeCoinKey = (clerkId: string, day: string): DayKey => ({
  key: `challenge:${day}:${clerkId}`,
  oldKey: `challenge:${day}`,
});

/** A strategy quiz's coins: once a skill a day per student. */
export const strategyCoinKey = (clerkId: string, skillId: string, day: string): DayKey => ({
  key: `strategy:${skillId}:${day}:${clerkId}`,
  oldKey: `strategy:${skillId}:${day}`,
});

/** A skill's first try: once for ever per student, whatever run it was in. `skillId` is the ID in use today
 *  (skills/ids72.ts currentSkillId), so a skill that ends never leaves a second one to be paid for. */
export const firstTryCoinKey = (clerkId: string, skillId: string): string =>
  `first-try:${currentSkillId(skillId)}:${clerkId}`;

/** The daily question's points: once a subject a day per student. Only the student's first answer
 *  of the day can earn (daily-challenge-actions.ts), and a student paid under the old shape already
 *  holds that answer, so this key needs no old-shape check. */
export const dailyPointKey = (clerkId: string, day: string, subject: string): string =>
  `daily:${day}:${subject}:${clerkId}`;
