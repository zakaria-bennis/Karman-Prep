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
import { SKILLS72 } from "@/lib/skills/ids72";
import { loadSkillLevels, type AnswerReads } from "@/lib/student/skill-levels-server";
import { clampLevel72 } from "../mastery";
import type { Level72 } from "../types";

const db = () => createAdminClient() as unknown as SupabaseClient;

export type Stored72 = Map<string, { level: Level72; sets: number }>;

/** Only the rows: the Library skills this student has a level saved for. A failed read reads as none
 *  (for screens); anything that writes a level reads with readStored72Read. */
export async function readStored72(clerkId: string): Promise<Stored72> {
  return (await readStored72Read(clerkId)) ?? new Map();
}

/** The same rows, or null when they could not be read. */
export async function readStored72Read(clerkId: string): Promise<Stored72 | null> {
  const out: Stored72 = new Map();
  const { data, error } = await db()
    .from("student_skill72_levels")
    .select("skill_id, level, sets")
    .eq("student_id", clerkId)
    .limit(200)
    .then(
      (r) => r,
      () => ({ data: null, error: true })
    );
  if (error || !data) return null;
  for (const r of data as { skill_id: string; level: number; sets: number }[])
    out.set(r.skill_id, { level: clampLevel72(r.level), sets: r.sets ?? 0 });
  return out;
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
  reads?: AnswerReads
): Promise<{ levels: Map<string, Level72>; stored: Stored72; ok: boolean }> {
  let ok = true;
  const [read, subs] = await Promise.all([
    readStored72Read(clerkId),
    loadSkillLevels(clerkId, exceptRun, reads).catch((e: unknown) => {
      console.error("[play] skill levels could not be read:", (e as Error)?.message);
      ok = false;
      return new Map();
    }),
  ]);
  const stored = read ?? new Map();
  if (!read) ok = false;
  const levels = new Map<string, Level72>();
  for (const s of SKILLS72) levels.set(s.id, level72(s.id, stored, subs));
  return { levels, stored, ok };
}

/** Saves levels (and, for a finished skill set, one more set) for some Library skills. Throws when the
 *  write fails, so a run's finish is applied again later (finish-run.ts) and a Second chance is
 *  finished later (second-chance.ts), never half saved without a trace. */
export async function saveLevels72(
  clerkId: string,
  rows: { skillId: string; level: Level72; sets: number }[]
): Promise<void> {
  if (!rows.length) return;
  const now = new Date().toISOString();
  const { error } = await db()
    .from("student_skill72_levels")
    .upsert(
      rows.map((r) => ({
        student_id: clerkId,
        skill_id: r.skillId,
        level: r.level,
        sets: r.sets,
        updated_at: now,
      })),
      { onConflict: "student_id,skill_id" }
    )
    .then(
      (r) => r,
      (e: unknown) => ({ error: e })
    );
  if (error) throw new Error("Library skill levels not saved");
}
