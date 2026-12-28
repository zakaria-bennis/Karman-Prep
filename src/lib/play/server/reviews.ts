// Spaced reviews on real data (rules: ../reviews.ts; table student_skill72_reviews, migration
// 20261122040200). Server only. A table not there yet reads as no reviews and saves nothing.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { stableHash } from "@/lib/catalog-practice/picker";
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { dueSkills, nextReview, outcomesOf, REVIEWS_MAX, type ReviewState } from "../reviews";
import { makeMath } from "./generated";
import { withEndedRows } from "./ended-rows";
import { pool72, type Item72 } from "./pool72";
import { addDayKey } from "@/lib/dates/calendar-days";
import { notedSkills } from "@/lib/student-memory/notes";
import { readNotes, userIdOf } from "@/lib/student-memory/store";
import { currentSkillId } from "@/lib/skills/ids72";
import { dayKey } from "@/lib/student/streak";
import { inTakenGroup, variantGroup } from "@/lib/assembler/variant-family";

const db = () => createAdminClient() as unknown as SupabaseClient;

type Row = { skill_id: string; step: number; due_on: string };
const stateOf = (r: Row): ReviewState => ({
  skillId: currentSkillId(r.skill_id),
  step: r.step,
  dueOn: r.due_on,
});

/** Every skill's review for this student. */
export async function loadReviews(clerkId: string): Promise<ReviewState[]> {
  const { data, error } = await db()
    .from("student_skill72_reviews")
    .select("skill_id, step, due_on")
    .eq("student_id", clerkId)
    .limit(200)
    .then(
      (r) => r,
      () => ({ data: null, error: true })
    );
  if (error || !data) return [];
  // a review saved under a skill that has ended is the review of the one that carries on for it: of two,
  // the one due first, at the lower step
  const by = new Map<string, ReviewState>();
  for (const r of (data as Row[]).map(stateOf)) {
    const had = by.get(r.skillId);
    by.set(
      r.skillId,
      had
        ? {
            ...r,
            step: Math.min(r.step, had.step),
            dueOn: r.dueOn < had.dueOn ? r.dueOn : had.dueOn,
          }
        : r
    );
  }
  return [...by.values()];
}

/** A skill's place on its review schedule after an activity, as an absolute row, and the place it
 *  was read at (null: none), so a run's finish applied again later writes only rows still as they
 *  were read (finish-run.ts). */
export type ReviewRow = {
  skillId: string;
  step: number;
  dueOn: string;
  before: { step: number; dueOn: string } | null;
};

/** Where each skill an activity touched moves along its schedule (a miss: back tomorrow). Reads
 *  only; empty when the schedule cannot be read. */
export async function reviewRowsFor(
  clerkId: string,
  answers: readonly { skillId: string; ok: boolean }[],
  today: string
): Promise<ReviewRow[]> {
  const outcomes = outcomesOf(answers);
  if (!outcomes.size) return [];
  const before = new Map((await loadReviews(clerkId)).map((s) => [s.skillId, s]));
  return [...outcomes].flatMap(([skillId, ok]) => {
    const prev = before.get(skillId);
    const next = nextReview(prev, skillId, ok, today);
    if (prev && next.step === prev.step && next.dueOn === prev.dueOn) return [];
    const was = prev ? { step: prev.step, dueOn: prev.dueOn } : null;
    return [{ skillId, step: next.step, dueOn: next.dueOn, before: was }];
  });
}

/** Saves review rows. Never breaks the activity's ending. */
export async function saveReviewRows(clerkId: string, rows: readonly ReviewRow[]): Promise<void> {
  if (!rows.length) return;
  const now = new Date().toISOString();
  const mine = rows.map((r) => ({
    student_id: clerkId,
    skill_id: r.skillId,
    step: r.step,
    due_on: r.dueOn,
    updated_at: now,
  }));
  const all = await withEndedRows(db(), "student_skill72_reviews", mine).catch(() => mine);
  await db()
    .from("student_skill72_reviews")
    .upsert(all, { onConflict: "student_id,skill_id" })
    .then(
      () => undefined,
      () => undefined
    );
}

export type ReviewPick = { item: Item72; snapshot: CatalogDeliverySnapshot };

/** The skills due for review today (at most `max`) and a dozen questions of each to choose from. */
export type ReviewPool = { due: string[]; pool: Awaited<ReturnType<typeof pool72>> };

/** Of the reviews, at most this many go to a mix-up the tutor or a session noticed. */
const NOTED_MAX = 2;
/** The skills with a note that keeps coming back, seen in the last two weeks: worth a question before
 *  their day comes round. One seen once waits for its day. */
async function notedOf(clerkId: string): Promise<string[]> {
  const userId = await userIdOf(clerkId).catch(() => null);
  const since = addDayKey(dayKey(Date.now()), -14);
  const back = (userId ? await readNotes(userId) : []).filter(
    (n) => n.kind !== "taught" && n.times > 1 && n.lastOn >= since
  );
  return notedSkills(back);
}

/** The reads behind `pickReviews`, which a caller can start before it knows what else is taken
 *  (the Daily 10 reads them beside its own questions; speed pass, 2026-12-03). */
export async function loadReviewPool(
  clerkId: string,
  today: string,
  opts: {
    maxDifficulty: number;
    practiceSet: boolean;
    answered: ReadonlyMap<string, string> | ReadonlySet<string>;
    max?: number;
  }
): Promise<ReviewPool> {
  const most = opts.max ?? REVIEWS_MAX;
  const [states, noted] = await Promise.all([loadReviews(clerkId), notedOf(clerkId)]);
  const due = [...new Set([...noted.slice(0, NOTED_MAX), ...dueSkills(states, today, most)])].slice(
    0,
    most
  );
  if (!due.length) return { due, pool: { items: [], snapshots: new Map() } };
  // one fresh question a due skill: a dozen of each to choose from
  const pool = (await pool72(due, opts.maxDifficulty, opts.practiceSet, 12, {
    answered: opts.answered,
  }).catch(() => null)) ?? {
    items: [],
    snapshots: new Map(),
  };
  return { due, pool };
}

/** Up to five review questions for today's Daily 10: one for each due skill, the most overdue
 *  first, a question of that skill the student has never answered and that is not already in
 *  `taken`. A due Math skill with none left gets one made on demand; any other is skipped. */
export async function pickReviews(
  clerkId: string,
  today: string,
  opts: {
    maxDifficulty: number;
    practiceSet: boolean;
    answered: ReadonlyMap<string, string> | ReadonlySet<string>;
    taken: ReadonlySet<string>;
    /** Variant families of the questions already in the set (variant-family.ts): never one more. */
    takenGroups?: ReadonlySet<string>;
    max?: number;
    /** `loadReviewPool` with the same options, when the caller started it already. */
    loaded?: Promise<ReviewPool>;
  }
): Promise<ReviewPick[]> {
  const { due, pool } = await (opts.loaded ?? loadReviewPool(clerkId, today, opts));
  if (!due.length) return [];
  const out: ReviewPick[] = [];
  const groups = new Set(opts.takenGroups ?? []);
  for (const skillId of due) {
    const fresh = pool.items
      .filter(
        (i) =>
          i.skill72 === skillId &&
          !opts.answered.has(i.id) &&
          !opts.taken.has(i.id) &&
          !inTakenGroup(i, groups) &&
          pool.snapshots.has(i.id)
      )
      .sort((a, b) => (a.id < b.id ? -1 : 1));
    if (!fresh.length) {
      // a Math skill with nothing fresh left gets a question made on demand, mid-way up
      const [made] = await makeMath(skillId, Math.min(4, opts.maxDifficulty), opts.practiceSet);
      if (made) out.push(made);
      continue;
    }
    const item = fresh[stableHash(`review:${clerkId}:${today}:${skillId}`) % fresh.length];
    groups.add(variantGroup(item));
    out.push({ item, snapshot: pool.snapshots.get(item.id)! });
  }
  return out;
}
