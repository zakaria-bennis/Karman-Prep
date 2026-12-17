// Migration 20261207200000_daily_candidates.sql on a real Postgres: the cache a refresh fills holds
// every question catalog_pool_rows' full read admits, and beyond them only a wrong-cluster one (both pools, the generated switch off and
// on), daily_candidate_ids reads it within its limits and wraps, a second run of the migration and a
// second refresh change nothing, only the service role may read it, and the migration completes where
// pg_cron is not offered. Same harness as catalog-pool-rows.pg.test.ts:
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run daily-candidates.pg
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { clusterLabelsForDomain, type SATDomain } from "@/lib/question-bank/taxonomy";
import { CASES, catalogPoolFixture } from "@/test/catalog-pool-fixture";
import { noteSkippedPg } from "@/test/pg/skipped-note";

type Row = Record<string, unknown>;
const target = process.env.CATALOG_POOL_PG;
noteSkippedPg("daily-candidates.pg.test.ts");
const ROOT = path.resolve(__dirname, "../../..");
const DATABASE = `daily_candidates_test_${process.pid}`;
const work = target ? mkdtempSync(path.join(tmpdir(), "daily-candidates-")) : "";

function psql(database: string, sql: string, role?: string) {
  const file = path.join(work, "run.sql");
  writeFileSync(file, `${role ? `set role ${role};\n` : ""}${sql}`);
  const run = spawnSync(
    "psql",
    [
      ...target!.split(/\s+/).filter(Boolean),
      "-d",
      database,
      "-X",
      "-q",
      "-At",
      "-v",
      "ON_ERROR_STOP=1",
      "-f",
      file,
    ],
    { encoding: "utf8", maxBuffer: 1 << 28 }
  );
  if (run.status !== 0) throw new Error(run.stderr || `psql failed (${run.status})`);
  return run.stdout.trim();
}

const MIGRATIONS = [
  "20261204010000_catalog_pool_rows.sql",
  "20261204020000_catalog_pool_rows_sample.sql",
  "20261204030000_catalog_pool_rows_gate_first.sql",
  "20261204040000_catalog_pool_rows_gate_once.sql",
  "20261206100000_pool_rows_tag_order.sql",
  "20261207100000_pool_rows_original_keys.sql",
];
const CACHE = "20261207200000_daily_candidates.sql";
const json = (value: unknown) => `$json$${JSON.stringify(value)}$json$`;
const catalog = CATALOG_SKILLS.map((s) => ({
  id: s.id,
  subject: s.subject,
  domain: s.domainId,
  clusters: clusterLabelsForDomain(s.domainId as SATDomain),
}));
const groups = CATALOG_SKILLS.map((s) => ({ id: s.id, kind: "catalog" }));
const lines = (out: string) => out.split("\n").filter(Boolean);
// The one known difference: the domain and cluster match needs the app's catalog, so the cache keeps a
// question whose cluster is wrong (the gate on the served ids drops it; it only costs a slot).
let wrongCluster = "";
const gateOrClusterMiss = (cache: string[], gate: string[]) => {
  expect(
    cache.filter((row) => !gate.includes(row)).every((row) => row.endsWith(wrongCluster))
  ).toBe(true);
  expect(gate.filter((row) => !cache.includes(row))).toEqual([]);
};

/** pool|skill|level|id of every question the full read admits for a plan's pool. */
function gateSet(max: number, practiceSet: boolean): string[] {
  const pool = practiceSet ? "core" : "mastery";
  return lines(
    psql(
      DATABASE,
      `select distinct '${pool}|' || (r->>'group_id') || '|' || (r->'question'->>'difficulty_level')
         || '|' || (r->'question'->>'id')
         from jsonb_array_elements(public.catalog_pool_rows(${json(catalog)}::jsonb,
           ${json(groups)}::jsonb, null, 1, ${max}, ${practiceSet}, null)) r
        order by 1;`,
      "service_role"
    )
  );
}
const cacheSet = (pool: string) =>
  lines(
    psql(
      DATABASE,
      `select pool || '|' || skill || '|' || level || '|' || question_id
         from public.daily_candidates where pool = '${pool}' order by 1;`
    )
  );

describe.skipIf(!target)("public.daily_candidates on Postgres", () => {
  beforeAll(() => {
    psql("postgres", `drop database if exists ${DATABASE}; create database ${DATABASE};`);
    psql(DATABASE, readFileSync(path.join(ROOT, "src/test/pg/catalog-pool-schema.sql"), "utf8"));
    const fixture = catalogPoolFixture();
    wrongCluster = fixture.math[CASES.wrongCluster];
    for (const migration of MIGRATIONS)
      psql(DATABASE, readFileSync(path.join(ROOT, "supabase/migrations", migration), "utf8"));
    for (const table of [
      "quiz_questions",
      "answer_choices",
      "answer_key_entries",
      "question_skills72",
    ]) {
      const columns = psql(
        DATABASE,
        `select string_agg(column_name, ',') from information_schema.columns
          where table_schema = 'public' and table_name = '${table}';`
      ).split(",");
      const rows = (fixture.tables[table] ?? []).map((row: Row) =>
        Object.fromEntries(columns.filter((c) => c in row).map((c) => [c, row[c]]))
      );
      psql(
        DATABASE,
        `insert into public.${table}
           select * from jsonb_populate_recordset(null::public.${table}, ${json(rows)}::jsonb);`
      );
    }
    // the cache's migration last (it fills on apply), as one transaction, twice: safe to re-run, and
    // it completes on a Postgres with no pg_cron
    const cache = readFileSync(path.join(ROOT, "supabase/migrations", CACHE), "utf8");
    for (let pass = 0; pass < 2; pass++) psql(DATABASE, `begin;\n${cache}\ncommit;`);
  }, 120_000);

  afterAll(() => {
    if (target) psql("postgres", `drop database if exists ${DATABASE};`);
  });

  it("holds exactly the questions the full read admits, in both pools", () => {
    expect(cacheSet("core").length).toBeGreaterThan(0);
    gateOrClusterMiss(cacheSet("core"), gateSet(6, true));
    gateOrClusterMiss(cacheSet("mastery"), gateSet(7, false));
  });

  it("follows the generated switch on a refresh, and records the value it was made under", () => {
    const off = cacheSet("mastery");
    psql(
      DATABASE,
      `update public.admin_switches set on_value = true where key = 'show_graded_generated';
       select public.refresh_daily_candidates();`
    );
    try {
      gateOrClusterMiss(cacheSet("mastery"), gateSet(7, false));
      expect(cacheSet("mastery").length).toBeGreaterThan(off.length);
      expect(psql(DATABASE, `select generated_shown from public.daily_candidates_meta;`)).toBe("t");
    } finally {
      psql(
        DATABASE,
        `update public.admin_switches set on_value = false where key = 'show_graded_generated';
         select public.refresh_daily_candidates();`
      );
    }
    expect(cacheSet("mastery")).toEqual(off);
  });

  it("a second refresh changes nothing", () => {
    const before = cacheSet("mastery");
    psql(DATABASE, `select public.refresh_daily_candidates();`);
    expect(cacheSet("mastery")).toEqual(before);
  });

  it("reads at most p_per_level ids per skill and level, wrapping round from p_from", () => {
    const skill = cacheSet("mastery")[0].split("|")[1];
    const read = (from: string, per: number) =>
      JSON.parse(
        psql(
          DATABASE,
          `select public.daily_candidate_ids('mastery', array['${skill}'], '${from}', ${per});`,
          "service_role"
        )
      ) as { refreshed_at: string; generated_shown_now: boolean; rows: [string, number, string][] };
    const all = read("00000000-0000-4000-8000-000000000000", 1000).rows;
    const levels = new Map<number, string[]>();
    for (const [, level, id] of all) levels.set(level, [...(levels.get(level) ?? []), id]);
    const answer = read("ffffffff-ffff-4fff-bfff-ffffffffffff", 2);
    expect(answer.refreshed_at).toBeTruthy();
    expect(answer.generated_shown_now).toBe(false);
    expect(levels.size).toBeGreaterThan(0);
    for (const [level, ids] of levels) {
      const got = answer.rows.filter(([, l]) => l === level).map(([, , id]) => id);
      // past the highest id: the window wraps to the lowest
      expect(got).toEqual([...ids].sort().slice(0, 2));
    }
  });

  // Checked by privilege, not by a denied call: the local Supabase image (17.6.1.106, 2026-12-07)
  // crashes the whole server on any function call its role may not make.
  it("only the service role may read the cache or call its functions", () => {
    const can = (sql: string) => psql(DATABASE, `select ${sql};`);
    for (const role of ["anon", "authenticated"]) {
      expect(can(`has_table_privilege('${role}', 'public.daily_candidates', 'select')`)).toBe("f");
      expect(can(`has_table_privilege('${role}', 'public.daily_candidates_meta', 'select')`)).toBe(
        "f"
      );
      expect(
        can(`has_function_privilege('${role}', 'public.refresh_daily_candidates()', 'execute')`)
      ).toBe("f");
      expect(
        can(
          `has_function_privilege('${role}', 'public.daily_candidate_ids(text, text[], uuid, integer)', 'execute')`
        )
      ).toBe("f");
    }
    expect(
      can(
        `has_function_privilege('service_role', 'public.daily_candidate_ids(text, text[], uuid, integer)', 'execute')`
      )
    ).toBe("t");
    expect(can(`has_table_privilege('service_role', 'public.daily_candidates', 'select')`)).toBe(
      "t"
    );
  });
});
