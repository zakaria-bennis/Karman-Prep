/*
 * The admin's switches for generated questions (founder, 2026-12-02), kept in admin_switches
 * (migration 20261202030000):
 *   show_graded_generated  graded generated questions reach students while on. Only the admin flips
 *                          it, in Settings. Off until he does.
 *   generate_on_demand     serve-time generation (serve.ts). Off, with no control.
 * Neither decides alone what a student sees: the database gate public.servable() does (./gate.ts).
 * An ungraded generated question is never served, whatever these say.
 * Read fresh each time (only admin pages and serve-time generation read them; the gate reads the
 * table itself). A switch that cannot be read counts as off. Server only.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";

export type GeneratedSwitch = "show_graded_generated" | "generate_on_demand";

const db = () => createAdminClient() as unknown as SupabaseClient;

async function read(key: GeneratedSwitch): Promise<boolean> {
  let on = false;
  try {
    const { data, error } = await db()
      .from("admin_switches")
      .select("on_value")
      .eq("key", key)
      .maybeSingle();
    on = !error && (data as { on_value?: boolean } | null)?.on_value === true;
  } catch {
    on = false;
  }
  return on;
}

/** True while the admin lets graded generated questions reach students. */
export const gradedShown = (): Promise<boolean> => read("show_graded_generated");

/** True while serve-time generation may make questions. Nothing turns it on. */
export const onDemandOn = (): Promise<boolean> => read("generate_on_demand");

/** The admin's release switch. The caller has already checked that the viewer is an admin. */
export async function setGradedShown(on: boolean, by: string): Promise<void> {
  const { error } = await db().from("admin_switches").upsert({
    key: "show_graded_generated",
    on_value: on,
    updated_by: by,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("The switch could not be saved");
  // The Daily 10's candidate cache (migration 20261207200000) is filled under one value of this
  // switch, and every start falls back to the slower full read while the two differ: fill it again
  // now. The switch is saved either way; a failed fill is logged and the daily refresh catches up.
  const { error: refill } = await db().rpc("refresh_daily_candidates");
  if (refill)
    console.error("[generated switch] the Daily 10 cache could not be refilled", refill.message);
}

/** The run that filed the bank's questions under the 79 skills (scripts/bank/move-skills/plan.ts), and the
 *  day the item models began to name them: a generated question filed before it and not by that run is
 *  still under the skill list of its day. */
const SORTED_RUN = "skills-79";
const SORTED_FROM = "2026-12-26T00:00:00Z";

/** True while a graded generated question is still filed under the older skill list: released, it would
 *  reach students as the wrong skill. */
export async function gradedUnsorted(): Promise<boolean> {
  const { data, error } = await db()
    .from("question_skills72")
    .select("question_id, quiz_questions!inner(release_tier)")
    .eq("decided_by", "generator")
    .neq("run", SORTED_RUN)
    .lt("tagged_at", SORTED_FROM)
    .eq("quiz_questions.release_tier", "graded")
    .limit(1);
  if (error) throw new Error("The generated questions' skills could not be read");
  return (data ?? []).length > 0;
}

/** Graded generated questions that reach students while the switch is on: live, ready, in practice. */
export async function gradedReadyCount(): Promise<number> {
  const { count, error } = await db()
    .from("quiz_questions")
    .select("id", { count: "exact", head: true })
    .eq("origin", "generated")
    .eq("release_tier", "graded")
    .eq("is_live", true)
    .in("publish_status", ["publish_ready", "publish_ready_with_verified_repair"])
    .eq("pool", "practice");
  if (error) throw new Error("The graded questions could not be counted");
  return count ?? 0;
}
