/*
 * Refile plan (dry run only; orchestrator, 2026-12-04): which already-stored v2 rows would move to
 * another catalog skill under the rule "a variant is filed under its SOURCE's catalog skill": the
 * catalog skill the real it was drafted from is served under (its answer_key_entries approved_tags,
 * else its quiz_questions.skill_id; source-pool.ts sourceCatalogOf). Until 2026-12-04 the loader filed every
 * row under placementFor(skill72), the first catalog skill the 72-skill bridges to.
 *
 * It reads only. It writes a plan of ids and skill ids, never question text, to the backups folder
 * outside the repo and prints counts. Any live change is the orchestrator's, after reading the plan.
 * For each row the plan says what such a change touches:
 *   - quiz_questions.skill_id (and domain, topic_cluster when the domain changes);
 *   - the answer_key_entries evidence: approved_tags (catalog skill, domain, labels), the
 *     independent_D_record and its review hash; and, when the domain changes, the seal
 *     (question_payload_sha256), since the seal covers domain and topic_cluster.
 *
 *   npx tsx scripts/generator/refile-plan.ts --target production --env <.env.local> [--skills "a,b"]
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { placementFor, placementIn } from "@/lib/generator/placement";
import { storedV2Rows } from "./mark-graded";
import { readSources, sourceCatalogOf } from "./source-pool";

const BACKUP_ROOT = "/Users/zakariabennis/Karman-Prep-wt/generator-backups";
const args = process.argv.slice(2);
const arg = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : undefined;
};

function client(): SupabaseClient {
  if (arg("target") !== "production") throw new Error("--target production is the only target");
  const env: Record<string, string> = {};
  for (const line of readFileSync(arg("env") ?? ".env.local", "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase URL or service key missing");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

type Row = { id: string; skill_id: string | null; domain: string | null; source_id: string | null };

async function readRows(db: SupabaseClient, ids: string[]): Promise<Map<string, Row>> {
  const m = new Map<string, Row>();
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db
      .from("quiz_questions")
      .select("id, skill_id, domain")
      .in("id", ids.slice(i, i + 100));
    if (error) throw new Error(error.message);
    for (const r of data ?? []) m.set(r.id, { ...(r as Row), source_id: null });
  }
  return m;
}

async function main() {
  const db = client();
  const only = arg("skills")
    ?.split(",")
    .map((x) => x.trim());
  const stored = (await storedV2Rows(db)).filter((r) => {
    const s = (r.generator as { skill72?: string } | null)?.skill72;
    return !only || (s && only.includes(s));
  });
  const meta = new Map(
    stored.map((r) => {
      const g = r.generator as { skill72: string; checks?: { source_id?: string | null } };
      return [r.id, { skill72: g.skill72, source: g.checks?.source_id ?? null }];
    })
  );
  const rows = await readRows(db, [...meta.keys()]);
  const sources = await readSources(
    db,
    [...meta.values()].map((m) => m.source ?? "")
  );

  const moves: Record<string, unknown>[] = [];
  const problems: { id: string; why: string }[] = [];
  let same = 0;
  let noSource = 0;
  const unfiled: { id: string; source_id: string }[] = [];
  for (const [id, m] of meta) {
    const row = rows.get(id)!;
    if (!m.source) {
      noSource++; // graded "new": no source, stays on the bridge's catalog skill
      continue;
    }
    const src = sources.get(m.source);
    if (!src) {
      problems.push({ id, why: `source ${m.source} not found` });
      continue;
    }
    const target = sourceCatalogOf(src);
    if (!target) {
      // the source is filed under no catalog skill: the row keeps the one it has
      unfiled.push({ id, source_id: m.source });
      continue;
    }
    if (target === row.skill_id) {
      same++;
      continue;
    }
    let to;
    try {
      to = placementIn(m.skill72, target);
    } catch (e) {
      problems.push({ id, why: (e as Error).message });
      continue;
    }
    moves.push({
      id,
      skill72: m.skill72,
      source_id: m.source,
      source_filed_by: src.catalog_tag ? "evidence" : "skill_id",
      source_skill_id_differs: !!(
        src.catalog_tag &&
        src.skill_id &&
        src.catalog_tag !== src.skill_id
      ),
      old_skill_id: row.skill_id,
      new_skill_id: to.catalogSkillId,
      bridge_skill_id: placementFor(m.skill72).catalogSkillId,
      old_domain: row.domain,
      new_domain: to.domainId,
      domain_changes: row.domain !== to.domainId,
      new_topic_cluster: row.domain !== to.domainId ? to.topicCluster : null,
    });
  }
  moves.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const byPair: Record<string, number> = {};
  const bySkill72: Record<string, number> = {};
  for (const mv of moves) {
    const k = `${mv.old_skill_id} -> ${mv.new_skill_id}`;
    byPair[k] = (byPair[k] ?? 0) + 1;
    bySkill72[String(mv.skill72)] = (bySkill72[String(mv.skill72)] ?? 0) + 1;
  }
  const plan = {
    rule: "a v2 variant is filed under its source's catalog skill: evidence tag, else skill_id (2026-12-04)",
    stored_v2_rows: meta.size,
    would_move: moves.length,
    already_under_source_skill: same,
    no_source_stays: noSource,
    source_unfiled_stays: unfiled.length,
    domain_changes: moves.filter((m) => m.domain_changes).length,
    by_change: byPair,
    by_skill72: bySkill72,
    problems,
    unfiled,
    rows: moves,
  };
  const json = JSON.stringify(plan, null, 1);
  const sha = createHash("sha256").update(json).digest("hex");
  const out = join(BACKUP_ROOT, `refile-plan-${new Date().toISOString().slice(0, 10)}`);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "refile-plan.json"), json);
  const { rows: _rows, unfiled: _unfiled, ...summary } = plan;
  void _rows;
  void _unfiled;
  console.log(JSON.stringify(summary, null, 1));
  console.log(`plan ${join(out, "refile-plan.json")} sha256 ${sha}`);
  console.log("dry run: nothing written");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
