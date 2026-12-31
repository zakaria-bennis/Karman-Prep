/*
 * Rewards for a real student (src/app/dashboard/student/_portal/Rewards.tsx): coins earned by practice (the point
 * awards the quiz flows already save), less what was spent on boxes and passes; the things to wear
 * won; the passes held; and what the character has on. Spending is saved by reward-actions.ts in
 * `portal_rewards` (migration 20261121200000).
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { summarisePoints, type PointAward } from "@/lib/student/skill-points";
import { dayKey } from "@/lib/student/streak";
import { challengeDaysOf, multiplierPath } from "@/lib/coins/multiplier";
import { challengeDayKey } from "@/lib/daily-challenge/selection";
import { readAllCounted } from "@/lib/db/read-all";
import { sourceOf } from "./coin-sources";
import { settledPasses } from "./pass-wait";

export interface RealRewards {
  coins: number;
  /** Every coin earned, today's, and the most earned in one day (Central time). */
  lifetime: number;
  today: number;
  bestDay: number;
  /** Coins earned in the last seven days, by where they came from. */
  week: { name: string; coins: number }[];
  owned: string[];
  passes: Record<string, number>;
  face: string;
  /** The characters whose challenge they have met, by face: theirs for good (characters-kept.ts). */
  unlocked: string[];
  outfit: Record<string, string>;
  /** The challenge multiplier coins are paid with now, its highest, and the most days in a row at its cap
   *  (src/lib/coins). */
  multiplier: { now: number; top: number; held: number };
  /** The coins or the student's things could not be read: the page says so, never "0 coins". */
  failed?: boolean;
}

export type RewardRow = {
  spent: number;
  owned: string[];
  passes: Record<string, number>;
  face: string;
  unlocked: string[];
  outfit: Record<string, string>;
};

type AwardRow = { award_key: string; skill_id: string | null; points: number; created_at: string };

/** A finished exam's coins. */
type ExamCoins = { id: string; coins: number; started_at: string; completed_at: string | null };

/** Every coin the student has earned, a page at a time. */
export async function loadAwards(
  db: SupabaseClient,
  clerkId: string,
  /** The student's exams, where the caller reads them anyway. */
  examCoins: Promise<readonly ExamCoins[]> = loadExamCoins(db, clerkId)
): Promise<PointAward[]> {
  // the three kinds of award at once, not one after another (speed pass, 2026-12-03)
  const [points, play, exams] = await Promise.all([
    loadPointAwards(db, clerkId),
    loadPlayAwards(db, clerkId),
    examCoins,
  ]);
  return [...points, ...play, ...examAwards(exams)];
}

/** The practice answers' point awards (student_point_awards), every row a page at a time. A page
 *  that fails, or more than 50,000 rows, throws: these once stopped quietly at 20 pages or at a
 *  failed page and kept the part read, a balance short with no sign (data audit review, 2026-12-04). */
async function loadPointAwards(db: SupabaseClient, clerkId: string): Promise<PointAward[]> {
  const rows = await readAllCounted<AwardRow>((from, to, count) =>
    db
      .from("student_point_awards")
      .select("award_key, skill_id, points, created_at", count)
      .eq("student_id", clerkId)
      .order("award_key", { ascending: true })
      .range(from, to)
  );
  return rows.map((r) => ({
    awardKey: r.award_key,
    skillId: r.skill_id,
    points: r.points,
    createdAt: r.created_at,
  }));
}

/** The coins each finished activity banked (student_coin_awards, migration 20261122040000), keyed
 *  by where they came from ("play:<source>:<run>"). Throws as loadPointAwards does. */
async function loadPlayAwards(db: SupabaseClient, clerkId: string): Promise<PointAward[]> {
  const rows = await readAllCounted<{
    award_key: string;
    source: string;
    coins: number;
    created_at: string;
  }>((from, to, count) =>
    db
      .from("student_coin_awards")
      .select("award_key, source, coins, created_at", count)
      .eq("student_id", clerkId)
      .order("award_key", { ascending: true })
      .range(from, to)
  );
  return rows.map((r) => ({
    awardKey: `play:${r.source}:${r.award_key}`,
    skillId: null,
    points: r.coins,
    createdAt: r.created_at,
  }));
}

/** The exams that paid coins, by improvement over the last exam (exam_sittings.coins). Throws as
 *  loadPointAwards does: read as none, they once left the balance short with no sign. */
async function loadExamCoins(db: SupabaseClient, clerkId: string): Promise<ExamCoins[]> {
  const { data, error } = await db
    .from("exam_sittings")
    .select("id, coins, started_at, completed_at")
    .eq("student_id", clerkId)
    .gt("coins", 0)
    .limit(1000);
  if (error) throw error;
  return (data ?? []) as ExamCoins[];
}

const examAwards = (exams: readonly ExamCoins[]): PointAward[] =>
  exams
    .filter((r) => r.coins > 0)
    .map((r) => ({
      awardKey: `exam:${r.id}`,
      skillId: null,
      points: r.coins,
      createdAt: r.completed_at ?? r.started_at,
    }));

/** The student's row. Throws when it cannot be read: only no row, with no error, is a new student.
 *  (Reading a failure as "nothing yet" once let the next write erase everything they had.) */
export async function loadRewardRow(db: SupabaseClient, clerkId: string): Promise<RewardRow> {
  const { data, error } = await db
    .from("portal_rewards")
    .select("spent, owned, passes, face, unlocked, outfit")
    .eq("student_id", clerkId)
    .maybeSingle();
  if (error) throw error;
  const row = (data ?? null) as Partial<RewardRow> | null;
  return {
    spent: row?.spent ?? 0,
    owned: row?.owned ?? [],
    passes: row?.passes ?? {},
    face: row?.face ?? "fox",
    unlocked: row?.unlocked ?? [],
    outfit: row?.outfit ?? {},
  };
}

/** What the old Daily 10 boxes cost (cost less bonus), retired 2026-11-22: boxes opened before the
 *  swap stay paid for. */
export async function loadOldBoxes(db: SupabaseClient, clerkId: string): Promise<number> {
  const { data, error } = await db
    .from("student_reward_boxes")
    .select("cost, bonus")
    .eq("student_id", clerkId)
    .limit(5000);
  if (error) throw error;
  return ((data ?? []) as { cost: number; bonus: number }[]).reduce(
    (n, b) => n + Number(b.cost) - Number(b.bonus),
    0
  );
}

export const earnedOf = (awards: readonly PointAward[], nowMs: number) =>
  summarisePoints(awards, nowMs).total;

const balanceOf = (earned: number, boxes: number, row: RewardRow) =>
  Math.max(0, earned - boxes - row.spent);

/** What the student holds this moment: their coins, things and passes. Throws when any part of it
 *  cannot be read, so a balance is never worked out from half of it. */
export async function loadHeld(db: SupabaseClient, clerkId: string, nowMs: number) {
  const [awards, row, boxes] = await Promise.all([
    loadAwards(db, clerkId),
    loadRewardRow(db, clerkId),
    loadOldBoxes(db, clerkId),
  ]);
  return {
    coins: balanceOf(earnedOf(awards, nowMs), boxes, row),
    owned: row.owned,
    passes: settledPasses(row.passes, row.spent, nowMs),
  };
}

/** What the rewards share with the rest of the portal's reads (student-rows.ts). Each may fail: the
 *  part it is for is then empty. */
export interface RewardSources {
  exams: Promise<readonly ExamCoins[]>;
  runs: Promise<readonly { id: string; kind: string }[]>;
  challenges: Promise<readonly { day: string; is_correct: boolean }[]>;
  saves: Promise<readonly { day: string }[]>;
}

export async function loadRewards(
  db: SupabaseClient,
  clerkId: string,
  nowMs: number,
  { exams, runs, challenges, saves }: RewardSources,
  /** The student's own time zone: "today" and "best day" are theirs, as the streak is. */
  ownZone: Promise<string>
): Promise<RealRewards> {
  // the page still draws when the student's things cannot be read, with no coins to spend (and
  // nothing is written from it); never with a balance worked out from part of the awards
  const [earned, read, boxes, answers, saved, ran, zone] = await Promise.all([
    loadAwards(db, clerkId, exams).catch(() => null),
    loadRewardRow(db, clerkId).catch(() => null),
    loadOldBoxes(db, clerkId).catch(() => null),
    challenges.catch(() => []),
    saves.catch(() => []),
    runs.catch(() => []),
    ownZone.catch(() => undefined),
  ]);
  const row = read ?? { spent: 0, owned: [], passes: {}, face: "fox", unlocked: [], outfit: {} };
  const awards = earned ?? [];
  const weekAgo = nowMs - 7 * 86_400_000;
  const week = new Map<string, number>();
  const byDay = new Map<string, number>();
  const seen = new Set<string>();
  const kinds = new Map(ran.map((r) => [r.id, r.kind]));
  for (const a of awards) {
    if (seen.has(a.awardKey)) continue;
    seen.add(a.awardKey);
    const day = dayKey(a.createdAt, zone);
    byDay.set(day, (byDay.get(day) ?? 0) + a.points);
    if (Date.parse(a.createdAt) < weekAgo) continue;
    const name = sourceOf(a.awardKey, (id) => kinds.get(id));
    week.set(name, (week.get(name) ?? 0) + a.points);
  }
  const lifetime = earnedOf(awards, nowMs);
  return {
    coins: earned && read && boxes !== null ? balanceOf(lifetime, boxes, row) : 0,
    failed: !earned || !read || boxes === null,
    lifetime,
    today: byDay.get(dayKey(nowMs, zone)) ?? 0,
    bestDay: Math.max(0, ...byDay.values()),
    week: [...week].map(([name, coins]) => ({ name, coins })).sort((a, b) => b.coins - a.coins),
    owned: row.owned,
    passes: settledPasses(row.passes, row.spent, nowMs),
    face: row.face,
    unlocked: row.unlocked,
    outfit: row.outfit,
    multiplier: multiplierPath(
      challengeDaysOf(answers),
      challengeDayKey(new Date(nowMs)),
      saved.map((s) => s.day)
    ),
  };
}
