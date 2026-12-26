/*
 * The move from one skill list to the next (founder, 2026-12-25: 72 skills become 79), worked out without
 * touching anything: which rows change, to what, and how each one goes back. run.ts does the reading and
 * the writing. Pure, so tests/unit/move-skills.test.ts can prove it on made-up students.
 *
 * What moves is a file of ids kept outside this public repository (--list):
 *   moves         each question that changes skill: { id, from, to }
 *   parents       for a skill, the old skills that gave it half or more of its questions, or ended in it
 *   bridgeBefore  the sub-skills each old skill read its level from when none was saved
 */
import { toPortalLevel, type PortalLevel } from "@/lib/portal/skill-bridge";
import { ENDED_SKILLS, SKILLS72, currentSkillId, endedInto } from "@/lib/skills/ids72";
import { level72, type SubLevels } from "@/lib/skills/level72";
import type { SkillLevel } from "@/components/portal/skill-levels";

export interface MoveList {
  moves: { id: string; from: string; to: string }[];
  parents: Record<string, string[]>;
  bridgeBefore: Record<string, string[]>;
  /** How many live original questions each skill has once everything has moved. */
  expected: Record<string, number>;
}

/** Marks a row this move wrote, so the way back touches no other. */
export const RUN = "skills-79";

/** A row of question_skills72, whole. Only `skill_id` and `run` ever change. */
export type Tag = { question_id: string; skill_id: string; run: string } & Record<string, unknown>;

export interface TagPlan {
  todo: Tag[];
  done: number;
  /** Filed under some other skill than the list says, or not in the bank: never touched. */
  strange: string[];
}

export function planTags(list: MoveList, now: readonly Tag[]): TagPlan {
  const by = new Map(now.map((t) => [t.question_id, t]));
  const out: TagPlan = { todo: [], done: 0, strange: [] };
  for (const { id, from, to } of list.moves) {
    const t = by.get(id);
    if (t?.skill_id === to) out.done += 1;
    else if (t?.skill_id === from) out.todo.push({ ...t, skill_id: to, run: RUN });
    else out.strange.push(id);
  }
  return out;
}

/** The saved rows to write back: only those that still stand as the move left them. */
export const tagsBack = (saved: readonly Tag[], now: readonly Tag[]): Tag[] => {
  const ours = new Set(now.filter((t) => t.run === RUN).map((t) => t.question_id));
  return saved.filter((t) => ours.has(t.question_id));
};

/* ---------------------------------------------------------------- students */

export interface LevelRow {
  student_id: string;
  skill_id: string;
  level: number;
  sets: number;
  /** One miss in the Daily 10 has put this level at risk; it goes wherever the level goes. */
  at_risk: boolean;
  /** Kept so the way back is exact; a row this move makes is stamped when it is written. */
  updated_at?: string;
}
export interface ReviewRow {
  student_id: string;
  skill_id: string;
  step: number;
  due_on: string;
}
export interface StudentPlan {
  levels: LevelRow[];
  reviews: ReviewRow[];
  /** Rows under skills that ended, folded into the rows above, then taken away. */
  gone: { levels: string[]; reviews: string[] };
}

/** The level the student saw on a skill of the old list, and whether it was at risk. */
function seenBefore(
  id: string,
  saved: ReadonlyMap<string, LevelRow>,
  subs: SubLevels,
  list: MoveList
): { level: number; at_risk: boolean } {
  const row = saved.get(id);
  if (row) return { level: row.level, at_risk: row.at_risk };
  const get = (s: string) =>
    subs instanceof Map ? subs.get(s) : (subs as Record<string, SkillLevel>)[s];
  const practiced = (list.bridgeBefore[id] ?? [])
    .map(get)
    .filter((l): l is SkillLevel => l !== undefined && l > 0)
    .map(toPortalLevel);
  if (!practiced.length) return { level: 0, at_risk: false };
  const sum = practiced.reduce<number>((a, b) => a + b, 0);
  return { level: Math.floor(sum / practiced.length), at_risk: false };
}

/**
 * One student's rows on the new list. A skill's level is the highest of the level the student saw on it
 * and on each old skill it mostly comes from, so nobody loses a level; a skill cut from several old ones
 * with no main one starts at Not started. The level takes its "at risk" with it; where two old skills give the
 * same level, one that is safe keeps it safe. Run again, it finds nothing left to do.
 */
export function planStudent(
  student: string,
  levels: readonly LevelRow[],
  reviews: readonly ReviewRow[],
  subs: SubLevels,
  list: MoveList
): StudentPlan {
  const saved = new Map(levels.map((r) => [r.skill_id, r]));
  const out: StudentPlan = { levels: [], reviews: [], gone: { levels: [], reviews: [] } };
  for (const { id } of SKILLS72) {
    const sources = new Set([id, ...(list.parents[id] ?? []), ...endedInto(id)]);
    const seen = [...sources].map((s) => seenBefore(s, saved, subs, list));
    const want = Math.max(...seen.map((s) => s.level));
    const folded = endedInto(id).filter((old) => saved.has(old));
    if (folded.length || level72(id, saved, subs) < want) {
      const sets = [id, ...folded].map((s) => saved.get(s)?.sets ?? 0);
      out.levels.push({
        student_id: student,
        skill_id: id,
        level: want as PortalLevel,
        sets: Math.max(...sets),
        at_risk: seen.filter((s) => s.level === want).every((s) => s.at_risk),
      });
    }
    out.gone.levels.push(...folded);
  }
  const due = new Map(reviews.map((r) => [r.skill_id, r]));
  for (const old of Object.keys(ENDED_SKILLS)) {
    const was = due.get(old);
    if (!was) continue;
    const id = currentSkillId(old);
    const other = due.get(id);
    // two reviews of one skill: the one due first, at the lower step
    const row = {
      ...was,
      skill_id: id,
      step: Math.min(was.step, other?.step ?? was.step),
      due_on: other && other.due_on < was.due_on ? other.due_on : was.due_on,
    };
    due.set(id, row);
    out.reviews = [...out.reviews.filter((r) => r.skill_id !== id), row];
    out.gone.reviews.push(old);
  }
  return out;
}
