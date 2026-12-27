/*
 * Mark stored generation-v2 rows as graded (orchestrator, 2026-12-02, after the graded-release
 * migration 20261202030000): every row that passed all the graders gets release_tier = 'graded', and
 * its hold is lifted (import_status 'ok', publish_status 'publish_ready', so is_live turns true). It
 * is then live and ready behind the gate: public.servable() serves it only while the founder's
 * show_graded_generated switch is on. 'variant' is never set here; a number variant that passed all
 * the graders is marked 'graded' like any other.
 *
 * A row is refused (left unmarked and held) when it is not origin generated, when any stored grader
 * verdict is not a pass, or when it has no source_id or no variant_family and its similarity verdict
 * is not "new" (a new design honestly has no source; orchestrator, 2026-12-02), or when its source is
 * not an original in pool practice (source-pool.ts; orchestrator, 2026-12-03). Dry run by default;
 * --apply-mark <sha> of the dry run writes exactly that plan, after a backup, and reads every row back.
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readSources, sourcePoolProblem, sourceSkillProblem, type SourceRow } from "./source-pool";

export type StoredRow = {
  id: string;
  origin: string;
  difficulty_level: number;
  import_status: string;
  publish_status: string;
  release_tier: string | null;
  is_live: boolean;
  figure_spec?: unknown;
  generator: Record<string, unknown> | null;
};

const COLS =
  "id, origin, difficulty_level, import_status, publish_status, release_tier, is_live, figure_spec, generator";

/** Every stored generated row the v2 loader can own: the held ones (import_status needs_review) and
 *  the marked ones (release_tier 'graded'; "is not null" with an order by id runs 8 s and times out
 *  inside the full read, "= 'graded'" 0.2 s), each read on its own partial index and paged (one select
 *  returns at most 1,000 rows; a JSON filter over the whole table times out). Only kind math-v2. */
export async function storedV2Rows(db: SupabaseClient): Promise<StoredRow[]> {
  const byId = new Map<string, StoredRow>();
  for (const held of [true, false]) {
    for (let from = 0; ; from += 1000) {
      let q = db.from("quiz_questions").select(COLS).eq("origin", "generated");
      q = held ? q.eq("import_status", "needs_review") : q.eq("release_tier", "graded");
      const { data, error } = await q.order("id").range(from, from + 999);
      if (error) throw new Error(`stored v2 rows: ${error.message}`);
      for (const r of (data ?? []) as StoredRow[])
        if ((r.generator as { kind?: string } | null)?.kind === "math-v2") byId.set(r.id, r);
      if ((data ?? []).length < 1000) break;
    }
  }
  return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

type Graders = {
  similarity?: { verdict?: string };
  identifiability?: string;
  difficulty?: { verdict?: string };
  choices?: string;
  figure?: string;
};
type Checks = {
  source_id?: string | null;
  frame_from?: string | null;
  variant_family?: string | null;
  graders?: Graders;
  render?: { verdict?: string; png_sha?: string };
};

const SIMILARITY_PASS = new Set(["new", "variant", "number-variant"]);

/** Why a stored row may not be marked graded; empty when it may. `sources` (origin and pool of each
 *  source id) adds the practice-pool check (orchestrator, 2026-12-03). */
export function markRefusals(r: StoredRow, sources?: Map<string, SourceRow>): string[] {
  const why: string[] = [];
  const c = ((r.generator ?? {}) as { checks?: Checks }).checks ?? {};
  if (sources && c.source_id) {
    const p = sourcePoolProblem(c.source_id, sources.get(c.source_id));
    if (p) why.push(p);
    const skill = (r.generator as { skill72?: string } | null)?.skill72;
    const k = skill ? sourceSkillProblem(skill, c.source_id, sources.get(c.source_id)) : null;
    if (k && k !== p) why.push(k);
    // a structure-changed row's frame donor obeys the same rules (frame-check.ts, 2026-12-04)
    if (c.frame_from) {
      const fp = sourcePoolProblem(c.frame_from, sources.get(c.frame_from));
      const fk = skill ? sourceSkillProblem(skill, c.frame_from, sources.get(c.frame_from)) : null;
      for (const w of new Set([fp, fk])) if (w) why.push(`frame_from: ${w}`);
    }
  }
  const g = c.graders ?? {};
  const sim = g.similarity?.verdict;
  if (r.origin !== "generated") why.push("not origin generated");
  if (!sim || !SIMILARITY_PASS.has(sim)) why.push(`similarity ${sim ?? "missing"}`);
  if (g.identifiability !== "pass") why.push(`identifiability ${g.identifiability ?? "missing"}`);
  if (g.difficulty?.verdict !== "pass")
    why.push(`difficulty ${g.difficulty?.verdict ?? "missing"}`);
  if (g.choices !== undefined && g.choices !== "pass") why.push(`choices ${g.choices}`);
  if (sim === "number-variant" && g.choices === undefined)
    why.push("number variant without a choices verdict");
  if (!c.source_id && sim !== "new") why.push("no source_id and not graded new");
  if (!c.variant_family && sim !== "new") why.push("no variant_family and not graded new");
  if (c.variant_family && c.source_id && c.variant_family !== `vf:${c.source_id}`)
    why.push("variant_family does not match source_id");
  // a drawn figure: the FIGURE grader and the render check must both have passed
  if (r.figure_spec != null) {
    if (g.figure !== "pass") why.push(`figure ${g.figure ?? "missing"}`);
    if (c.render?.verdict !== "pass" || !c.render.png_sha) why.push("no render check pass");
  }
  return why;
}

const LIFT = { release_tier: "graded", import_status: "ok", publish_status: "publish_ready" };

export async function markGraded(
  db: SupabaseClient,
  backupRoot: string,
  label: string,
  applySha: string | undefined
) {
  const rows = await storedV2Rows(db);
  const sid = (r: StoredRow) => String((r.generator as { stable_id?: string }).stable_id);
  const skill = (r: StoredRow) => String((r.generator as { skill72?: string }).skill72);
  const batch = (r: StoredRow) =>
    String(((r.generator as { checks?: { batch?: string } }).checks ?? {}).batch);
  const already = rows.filter((r) => r.release_tier === "graded");
  const open = rows.filter((r) => r.release_tier !== "graded");
  const srcs = await readSources(
    db,
    open.flatMap((r) => {
      const c = (r.generator as { checks?: Checks }).checks;
      return [String(c?.source_id ?? ""), String(c?.frame_from ?? "")];
    })
  );
  const why = (r: StoredRow) => markRefusals(r, srcs);
  const mark = open.filter((r) => !why(r).length);
  const refused = open.filter((r) => why(r).length);
  const verdict = (r: StoredRow) =>
    String(
      ((r.generator as { checks?: Checks }).checks?.graders?.similarity ?? {}).verdict ?? "missing"
    );
  const tally = (list: StoredRow[], key: (r: StoredRow) => string) =>
    Object.fromEntries(
      Object.entries(
        list.reduce<Record<string, number>>((m, r) => ((m[key(r)] = (m[key(r)] ?? 0) + 1), m), {})
      ).sort()
    );
  const plan = JSON.stringify(
    {
      label,
      sets: LIFT,
      stored_v2_rows: rows.length,
      already_graded: already.length,
      to_mark: mark.length,
      refused: refused.length,
      to_mark_by_skill: tally(mark, skill),
      to_mark_by_similarity: tally(mark, verdict),
      to_mark_by_batch: tally(mark, batch),
      refused_rows: refused.map((r) => ({
        id: r.id,
        stable_id: sid(r),
        why: why(r),
      })),
      rows: mark.map((r) => ({ id: r.id, stable_id: sid(r), skill: skill(r) })),
    },
    null,
    1
  );
  const sha = createHash("sha256").update(plan).digest("hex");
  const out = join(backupRoot, `mark-graded-${label}`);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "mark-dry-run.json"), plan);
  console.log(
    `stored v2 rows ${rows.length}: mark ${mark.length}, refused ${refused.length}, already graded ${already.length}`
  );
  console.log(`report ${join(out, "mark-dry-run.json")} sha256 ${sha}`);
  if (!applySha) return console.log("dry run: nothing changed");
  if (applySha !== sha) throw new Error("--apply-mark sha does not match this dry run; refusing");
  writeFileSync(join(out, "backup-before-mark.json"), JSON.stringify(mark, null, 1));
  for (let i = 0; i < mark.length; i += 100) {
    const ids = mark.slice(i, i + 100).map((r) => r.id);
    const u = await db
      .from("quiz_questions")
      .update(LIFT)
      .in("id", ids)
      .eq("origin", "generated")
      .is("release_tier", null)
      .eq("import_status", "needs_review");
    if (u.error) throw new Error(`mark: ${u.error.message}`);
  }
  // read back: every planned row graded, live and ready; nothing else changed tier
  const bad: string[] = [];
  for (let i = 0; i < mark.length; i += 100) {
    const { data, error } = await db
      .from("quiz_questions")
      .select(COLS)
      .in(
        "id",
        mark.slice(i, i + 100).map((r) => r.id)
      );
    if (error) throw new Error(`read back: ${error.message}`);
    for (const r of (data ?? []) as StoredRow[])
      if (
        r.release_tier !== "graded" ||
        !r.is_live ||
        r.import_status !== "ok" ||
        r.publish_status !== "publish_ready"
      )
        bad.push(
          `${sid(r)} (${r.release_tier}, live ${r.is_live}, ${r.import_status}, ${r.publish_status})`
        );
  }
  const after = await storedV2Rows(db);
  const graded = after.filter((r) => r.release_tier === "graded").length;
  console.log(
    `marked ${mark.length - bad.length} of ${mark.length}; graded now ${graded}; backup in ${out}`
  );
  if (bad.length)
    throw new Error(`read back found ${bad.length} rows not graded and live: ${bad.join(", ")}`);
}
