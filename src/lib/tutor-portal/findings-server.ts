// Reads one student's answers and works out what a tutor should know (./findings.ts). Server only;
// the caller has checked the tutor may see this student.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { exactCost, reinforceOfToday } from "@/lib/exams/reinforce";
import type { ExamResult } from "@/lib/exams/result";
import { readNotes, userIdOf } from "@/lib/student-memory/store";
import { currentSkillId } from "@/lib/skills/ids72";
import { dayKey } from "@/lib/student/streak";
import { loadPlanAnswers } from "@/lib/study-plan/answers";
import { classFindings, findingsOf, type ClassFinding, type Findings } from "./findings";

/** As far back as the study plan reads (src/lib/study-plan/store.ts). */
const LOOK_BACK = 45 * 86_400_000;

const db = () => createAdminClient() as unknown as SupabaseClient;

/** Saved levels by skill; a level saved under a skill that has ended counts for the one that carries on for it. */
function savedLevels(rows: readonly { skill_id: string; level: number }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) {
    const id = currentSkillId(r.skill_id);
    out[id] = Math.max(r.level, out[id] ?? 0);
  }
  return out;
}

/** Null when the answers could not be read: the page opens and says so. */
export async function loadFindings(clerkId: string, nowMs = Date.now()): Promise<Findings | null> {
  const d = db();
  const since = new Date(nowMs - LOOK_BACK).toISOString();
  try {
    const [read, levels, exam, notes] = await Promise.all([
      loadPlanAnswers(d, clerkId, since),
      d.from("student_skill72_levels").select("skill_id, level").eq("student_id", clerkId),
      d
        .from("exam_sittings")
        .select("result")
        .eq("student_id", clerkId)
        .not("completed_at", "is", null)
        .gte("completed_at", since)
        .order("completed_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      userIdOf(clerkId, d)
        .then((id) => (id ? readNotes(id, d, nowMs) : []))
        .catch(() => []),
    ]);
    const cost = (exam.data as { result: ExamResult | null } | null)?.result?.reinforce;
    return findingsOf({
      answers: read.answers,
      levels: savedLevels((levels.data ?? []) as { skill_id: string; level: number }[]),
      cost: cost
        ? Object.fromEntries(reinforceOfToday(cost).map((r) => [r.skillId, exactCost(r)]))
        : undefined,
      notes,
      today: dayKey(nowMs),
    });
  } catch (e) {
    console.error("[tutor] findings could not be read:", (e as Error)?.message ?? e);
    return null;
  }
}

/** The most students a class's findings read one by one. */
const CLASS_MAX = 30;

/** Each student of a class with what they need, for the class's page and its next lesson. */
export async function classMembersFindings(
  cohortId: string
): Promise<{ clerkId: string; first: string; findings: Findings | null }[]> {
  const { data, error } = await db()
    .from("cohort_members")
    .select("user:users!cohort_members_user_id_fkey(clerk_id, first_name)")
    .eq("cohort_id", cohortId)
    .is("left_at", null)
    .limit(CLASS_MAX);
  if (error) throw error;
  const who = (
    (data ?? []) as unknown as { user: { clerk_id: string; first_name: string | null } | null }[]
  ).flatMap((m) =>
    m.user ? [{ clerkId: m.user.clerk_id, first: m.user.first_name?.trim() || "Student" }] : []
  );
  return Promise.all(who.map(async (w) => ({ ...w, findings: await loadFindings(w.clerkId) })));
}

/** The skills most of a class still misses. Null when they could not be read. */
export async function loadClassFindings(cohortId: string): Promise<ClassFinding[] | null> {
  try {
    const each = await classMembersFindings(cohortId);
    return classFindings(each.map((e) => ({ first: e.first, teach: e.findings?.teach ?? [] })));
  } catch (e) {
    console.error("[tutor] a class's findings could not be read:", (e as Error)?.message ?? e);
    return null;
  }
}
