/*
 * Times the quiz-start pool read (public.catalog_pool_rows) for every mode the app calls it with, and
 * the two admin count views, against one database. Fails (exit 1) when a call is over its limit, so a
 * slow plan cannot come back silently.
 *
 *   npx tsx scripts/dev/pool-rows-timing.ts --local            # the local Docker database
 *   npx tsx scripts/dev/pool-rows-timing.ts --live             # the linked live project, read only
 *   npx tsx scripts/dev/pool-rows-timing.ts --live --skip daily10   # leave a check out
 *   npx tsx scripts/dev/pool-rows-timing.ts --print-sql        # print the statements, run nothing
 *   (from a worktree: SUPABASE_WORKDIR=<main checkout> so the CLI finds the linked project)
 *   npx tsx scripts/dev/pool-rows-timing.ts --local --digest out.json
 *       also writes an md5 of every call's whole result (many windows, both plans, levels), so two
 *       versions of the function can be compared: run before and after a migration and diff the files.
 *
 * Read only. Every statement is `explain (analyze, buffers)` of a select, or a plain select: the
 * function is stable and writes nothing. --live goes through `supabase db query --linked` (the
 * Management API), so it runs as postgres with no 8 s PostgREST timeout: the times are the database's
 * own. Limits: the first run (cold) under 1000 ms, the best of the next two (warm) under 300 ms.
 * Prints no question text: only times, buffer counts and row counts.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { clusterLabelsForDomain, type SATDomain } from "@/lib/question-bank/taxonomy";
import { SKILLS72 } from "@/lib/skills/ids72";

const args = process.argv.slice(2);
const live = args.includes("--live");
const digestAt = args.includes("--digest") ? args[args.indexOf("--digest") + 1] : null;
/** Checks to leave out, comma-separated (--skip daily10): one slow call can hold a small live
 *  machine's CPU for a minute. */
const skip = new Set(args.includes("--skip") ? args[args.indexOf("--skip") + 1].split(",") : []);
const COLD_MS = Number(process.env.COLD_MS ?? 1000);
const WARM_MS = Number(process.env.WARM_MS ?? 300);

function run(sql: string): string {
  if (live) {
    // the SQL goes in a file (-f): a long statement given as an argument hangs the CLI's Management
    // API call with no output (2026-12-07; a Daily 10 call is about 8 KB of arguments)
    const dir = mkdtempSync(path.join(tmpdir(), "pool-rows-"));
    const file = path.join(dir, "q.sql");
    writeFileSync(file, sql);
    try {
      const done = spawnSync(
        "supabase",
        [
          "db",
          "query",
          "--linked",
          "-o",
          "csv",
          "--agent=no",
          // the linked project lives in the main checkout (supabase/.temp), not in a worktree
          ...(process.env.SUPABASE_WORKDIR ? ["--workdir", process.env.SUPABASE_WORKDIR] : []),
          "-f",
          file,
        ],
        { encoding: "utf8", maxBuffer: 64 << 20, timeout: 180_000 }
      );
      // the CLI (v2.90) can print its whole answer and then never exit: what it printed counts
      if (done.stdout?.trim()) return done.stdout;
      throw new Error(
        `supabase db query gave nothing (status ${done.status}, ${done.error?.message ?? "no error"}): ${done.stderr?.slice(-300)}`
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  return execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "supabase_db_karman-local",
      "psql",
      "-U",
      "postgres",
      "-At",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input: sql, encoding: "utf8", maxBuffer: 64 << 20 }
  );
}

const lit = (s: string) => `'${s.replace(/'/g, "''")}'`;
const catalogOf = (ids: readonly string[]) =>
  JSON.stringify(
    CATALOG_SKILLS.filter((s) => ids.includes(s.id)).map((s) => ({
      id: s.id,
      subject: s.subject,
      domain: s.domainId,
      clusters: clusterLabelsForDomain(s.domainId as SATDomain),
    }))
  );
type Call = {
  skills?: readonly string[];
  groups?: { id: string; kind: "tag72" | "catalog" }[];
  only?: string;
  max?: number;
  practiceSet?: boolean;
  per?: number;
  from?: string;
  single?: boolean;
  student?: string;
};
const ALL = CATALOG_SKILLS.map((s) => s.id);
const call = (c: Call) =>
  `public.catalog_pool_rows(${lit(catalogOf(c.skills ?? ALL))}::jsonb, ${
    c.groups ? `${lit(JSON.stringify(c.groups))}::jsonb` : "null"
  }, ${c.only ?? "null"}, 1, ${c.max ?? 7}, ${c.practiceSet ?? false}, ${c.per ?? "null"}, ${
    c.from ? `${lit(c.from)}::uuid` : "null"
  }, null, ${c.single ?? false}, ${c.student ? lit(c.student) : "null"})`;

const math72 = SKILLS72.filter((s) => s.section !== "Reading and Writing").map((s) => s.id);
const rw72 = SKILLS72.filter((s) => s.section === "Reading and Writing").map((s) => s.id);
const tag = (ids: string[]) => ids.map((id) => ({ id, kind: "tag72" as const }));
const cat = (ids: readonly string[]) => ids.map((id) => ({ id, kind: "catalog" as const }));
const STUDENT = "dev_seed_student";

/** One call per mode, as the app makes it (src/lib/assembler, src/lib/play/server). */
const modes = (from: string, practiceSet = false, max = 7): Record<string, string> => ({
  // daily-ten-run.ts -> loadAdmittedSample: every catalog skill, a window of 15 each
  daily10: call({
    groups: cat(ALL),
    per: 15,
    from,
    single: true,
    student: STUDENT,
    practiceSet,
    max,
  }),
  // time-trial-run.ts / trials.ts -> pool72: a section's Library skills
  trial: call({
    groups: tag(rw72.slice(0, 10)),
    per: 20,
    from,
    single: true,
    student: STUDENT,
    practiceSet,
    max,
  }),
  // play-runs.ts skill set -> pool72 on one Library skill
  skillset: call({
    groups: tag([math72[3]]),
    per: 80,
    from,
    single: true,
    student: STUDENT,
    practiceSet,
    max,
  }),
  // endless on the Math section -> pool72, POOL72_CAP 300 over its skills
  endless: call({
    groups: tag(math72),
    per: Math.floor(300 / math72.length),
    from,
    single: true,
    student: STUDENT,
    practiceSet,
    max,
  }),
  // daily challenge / catalog quiz -> fetchCatalogQuestionPool: one catalog skill, every key
  challenge: call({ skills: [ALL[5]], groups: cat([ALL[5]]), practiceSet, max }),
  // exam assembly (runs.ts loadAdmittedBank): one catalog skill at a time, every key
  exam_skill: call({ skills: [ALL[0]], groups: cat([ALL[0]]), practiceSet, max }),
});

/** One timed run. A call the CLI or the Management API drops is tried once more; one that fails
 *  twice counts as NaN (reported, and a failed check), so one dropped connection never ends the run. */
function timeOnce(sql: string): { ms: number; buffers: string } {
  let out = "";
  for (let attempt = 1; attempt <= 2 && !out; attempt++) {
    try {
      out = run(`explain (analyze, buffers, costs off, timing off) ${sql};`);
    } catch (error) {
      console.error(
        `  call failed (attempt ${attempt}): ${(error as Error).message.split("\n")[0]}`
      );
    }
  }
  const ms = Number(/Execution Time: ([\d.]+) ms/.exec(out)?.[1] ?? NaN);
  const buffers = /Buffers: ([^\n"]+)/.exec(out)?.[1]?.trim() ?? "";
  return { ms, buffers };
}

const checks: [string, string][] = [
  ...Object.entries(modes("3f2a1c4e-0000-4000-8000-000000000000")).map(
    ([k, v]) => [k, `select jsonb_array_length(${v})`] as [string, string]
  ),
  ["view skill72_origin_counts", "select * from public.skill72_origin_counts"],
  ["view skill72_reachable_counts", "select * from public.skill72_reachable_counts"],
];

if (args.includes("--print-sql")) {
  // the exact read-only statements, to paste into the live SQL editor after a deploy
  console.log(
    "-- 1. the new indexes are there\nselect indexname from pg_indexes where indexname in ('answer_key_entries_catalog_skill_question_idx', 'answer_key_entries_generated_catalog_skill_question_idx', 'quiz_questions_live_practice_origin_idx');"
  );
  console.log(
    "-- 2. they are used: idx_scan grows after the calls below\nselect indexrelname, idx_scan from pg_stat_user_indexes where indexrelname like '%catalog_skill_question_idx' or indexrelname = 'quiz_questions_live_practice_origin_idx';"
  );
  for (const [name, sql] of checks)
    console.log(`-- 3. ${name}\nexplain (analyze, buffers) ${sql};`);
  process.exit(0);
}

let failed = 0;
console.log(
  `database: ${live ? "live (read only)" : "local docker"}; cold < ${COLD_MS} ms, warm < ${WARM_MS} ms`
);
for (const [name, sql] of checks) {
  if (skip.has(name)) {
    console.log(`skip ${name}`);
    continue;
  }
  const runs = [timeOnce(sql), timeOnce(sql), timeOnce(sql)];
  const cold = runs[0].ms;
  const warm = Math.min(runs[1].ms, runs[2].ms);
  const ok = cold < COLD_MS && warm < WARM_MS;
  if (!ok) failed++;
  console.log(
    `${ok ? "ok  " : "SLOW"} ${name.padEnd(30)} first ${cold.toFixed(0).padStart(6)} ms  warm ${warm
      .toFixed(0)
      .padStart(6)} ms  (${runs.map((r) => r.ms.toFixed(0)).join(", ")})  ${runs[1].buffers}`
  );
}

if (digestAt) {
  // the whole result of many calls, as an md5 each: several windows, both plans, a lower level cap
  const froms = [
    "00000000-0000-4000-8000-000000000000",
    "3f2a1c4e-0000-4000-8000-000000000000",
    "80000000-0000-4000-8000-000000000000",
    "c1d2e3f4-0000-4000-8000-000000000000",
    "ffffffff-0000-4000-8000-000000000000",
  ];
  const digests: Record<string, string> = {};
  for (const from of froms)
    for (const [practiceSet, max] of [
      [false, 7],
      [true, 5],
    ] as const)
      for (const [name, sql] of Object.entries(modes(from, practiceSet, max))) {
        const key = `${name} from=${from.slice(0, 8)} practiceSet=${practiceSet} max=${max}`;
        const out = run(
          `select md5(r::text) || ' ' || jsonb_array_length(r) from (select ${sql} as r) x;`
        );
        digests[key] = out.trim().split("\n").pop()!.replace(/"/g, "");
      }
  writeFileSync(digestAt, JSON.stringify(digests, null, 2) + "\n");
  console.log(`digests of ${Object.keys(digests).length} calls written to ${digestAt}`);
}
process.exit(failed ? 1 : 0);
