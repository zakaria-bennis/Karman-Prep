/*
 * Server only. Each student's level on each of the skills (student_skill72_levels, migration
 * 20261122040000). A skill with a row reads it; a skill without one reads the old sub-skill levels
 * through the bridge (src/lib/portal/skill-bridge.ts), so nothing a student earned before is lost.
 * A table not there yet reads as no rows, and a failed write is logged, never thrown into a quiz.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { level72 } from "@/lib/skills/level72";
import { SKILLS72, currentSkillId } from "@/lib/skills/ids72";
import {
  loadSkillLevels,
  startAnswerReads,
  type AnswerReads,
  type SkillAnswer,
} from "@/lib/student/skill-levels-server";
import { BRIDGE } from "@/lib/portal/skill-bridge";
import { RUN_TO_REACH, clampLevel72 } from "../mastery";
import { withEndedRows } from "./ended-rows";
import type { Level72 } from "../types";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** The skills that read a sub-skill (a few are shared by two). */
const SKILLS_OF = new Map<string, string[]>();
for (const s of SKILLS72)
  for (const sub of BRIDGE[s.id] ?? []) SKILLS_OF.set(sub, [...(SKILLS_OF.get(sub) ?? []), s.id]);

export type Stored72 = Map<string, { level: Level72; sets: number; atRisk: boolean }>;

/** Only the rows: the Library skills this student has a level saved for, a row under a skill that has ended read as
 *  one with the row of the skill that carries on for it (level72.ts has the rule). A failed read reads as none
 *  (for screens); anything that writes a level reads with readStored72Read. */
export async function readStored72(clerkId: string): Promise<Stored72> {
  return (await readStored72Read(clerkId)) ?? new Map();
}

/** The same rows, or null when they could not be read. */
export async function readStored72Read(clerkId: string): Promise<Stored72 | null> {
  const out: Stored72 = new Map();
  const { data, error } = await db()
    .from("student_skill72_levels")
    .select("skill_id, level, sets, at_risk")
    .eq("student_id", clerkId)
    .limit(200)
    .then(
      (r) => r,
      () => ({ data: null, error: true })
    );
  if (error || !data) return null;
  for (const r of data as {
    skill_id: string;
    level: number;
    sets: number;
    at_risk: boolean | null;
  }[]) {
    const id = currentSkillId(r.skill_id);
    const row = {
      level: clampLevel72(r.level),
      sets: r.sets ?? 0,
      atRisk: r.at_risk === true,
    };
    const had = out.get(id);
    out.set(id, had ? asOne(had, row) : row);
  }
  return out;
}

type Row72 = { level: Level72; sets: number; atRisk: boolean };

/** Two rows of one skill: the higher level, which is safe if either row at that level is, and the more sets. */
function asOne(a: Row72, b: Row72): Row72 {
  const top =
    a.level === b.level ? { ...a, atRisk: a.atRisk && b.atRisk } : a.level > b.level ? a : b;
  return { ...top, sets: Math.max(a.sets, b.sets) };
}

/** Every Library skill's level by id, by the one rule every screen reads (src/lib/skills/level72.ts).
 *  `exceptRun`: the level before that run. A run finishing reads levels after its answers are saved,
 *  and the bridge would count them (data audit, 2026-12-04: a first Daily 10 took untouched skills
 *  from Not started to Understanding, one level from the bridge and one from the move). `ok`: both
 *  reads worked. A read that failed reads as none, which is fine to show and never fine to save
 *  from: a level or a set count worked out from it would write over the real one. */
export async function loadLevels72(
  clerkId: string,
  exceptRun?: string,
  /** Answer reads already started for this student, shared (startAnswerReads). */
  reads: AnswerReads = startAnswerReads(clerkId)
): Promise<{
  levels: Map<string, Level72>;
  stored: Stored72;
  ok: boolean;
  /** The skills with 3 right in a row by the student's answers, that run's own among them. */
  earned: Set<string>;
}> {
  let ok = true;
  const none = (e: unknown) => {
    console.error("[play] skill levels could not be read:", (e as Error)?.message);
    ok = false;
    return new Map();
  };
  const [read, subs, answers] = await Promise.all([
    readStored72Read(clerkId),
    loadSkillLevels(clerkId, exceptRun, reads).catch(none),
    // a failed read is told by loadSkillLevels; here it only means that nothing is earned by it
    Promise.all([reads.practice, reads.runs]).then(
      (both) => both.flat(),
      () => []
    ),
  ]);
  const stored = read ?? new Map();
  if (!read) ok = false;
  const levels = new Map<string, Level72>();
  for (const s of SKILLS72) levels.set(s.id, level72(s.id, stored, subs));
  return { levels, stored, ok, earned: threeInARow(answers) };
}

/** The skills with 3 right in a row, without a hint, in whichever of their sub-skills the three fell. */
export function threeInARow(
  answers: readonly Pick<SkillAnswer, "subSkillId" | "correct" | "hint" | "at">[]
): Set<string> {
  const inOrder = [...answers].sort((a, b) => +new Date(a.at) - +new Date(b.at));
  const run = new Map<string, number>();
  const earned = new Set<string>();
  for (const a of inOrder)
    for (const id of SKILLS_OF.get(a.subSkillId) ?? []) {
      const now = a.correct && !a.hint ? (run.get(id) ?? 0) + 1 : 0;
      run.set(id, now);
      if (now >= RUN_TO_REACH[1]) earned.add(id);
    }
  return earned;
}

/** Saves levels (and, for a finished skill set, one more set) for some Library skills. Throws when the
 *  write fails, so a run's finish is applied again later (finish-run.ts) and a Second chance is
 *  finished later (second-chance.ts), never half saved without a trace. */
export async function saveLevels72(
  clerkId: string,
  rows: { skillId: string; level: Level72; sets: number; atRisk: boolean }[]
): Promise<void> {
  if (!rows.length) return;
  const now = new Date().toISOString();
  const all = await withEndedRows(
    db(),
    "student_skill72_levels",
    rows.map((r) => ({
      student_id: clerkId,
      skill_id: r.skillId,
      level: r.level,
      sets: r.sets,
      at_risk: r.atRisk,
      updated_at: now,
    }))
  );
  const { error } = await db()
    .from("student_skill72_levels")
    .upsert(all, { onConflict: "student_id,skill_id" })
    .then(
      (r) => r,
      (e: unknown) => ({ error: e })
    );
  if (error) throw new Error("Library skill levels not saved");
}
