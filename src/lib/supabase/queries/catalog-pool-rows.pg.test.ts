// The SQL of migration 20261204010000_catalog_pool_rows.sql on a real Postgres, held to its port in
// src/test/memory-pool-rows.ts (which catalog-pool-rows.test.ts holds to the old reads): the same rows
// for the same arguments, the same slim evidence, and only the service role may call it.
//
// Needs psql and a Postgres it may create a throwaway database on, so it runs only when
// CATALOG_POOL_PG names one, as psql arguments:
//   CATALOG_POOL_PG="-h /path/to/socket-dir -p 5499 -U postgres" npx vitest run catalog-pool-rows.pg
// It loads src/test/pg/catalog-pool-schema.sql (stand-ins for the production tables) and the
// migration, then drops the database.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { clusterLabelsForDomain, type SATDomain } from "@/lib/question-bank/taxonomy";
import { catalogPoolFixture, MATH, READING } from "@/test/catalog-pool-fixture";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import { admissionEvidence } from "./catalog-pool-rows";

type Row = Record<string, unknown>;
const target = process.env.CATALOG_POOL_PG;
const ROOT = path.resolve(__dirname, "../../../..");
const DATABASE = `catalog_pool_test_${process.pid}`;
const work = target ? mkdtempSync(path.join(tmpdir(), "catalog-pool-")) : "";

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

const json = (value: unknown) => `$json$${JSON.stringify(value)}$json$`;

const fixture = catalogPoolFixture();
const STUDENT = "user_pg_student";
const answered = fixture.math.slice(14, 20);
fixture.tables.quiz_runs = [{ id: "a0000000-0000-4000-8000-000000000001", student_id: STUDENT }];
fixture.tables.quiz_run_responses = answered.map((questionId, n) => ({
  id: `a1000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  run_id: "a0000000-0000-4000-8000-000000000001",
  question_id: questionId,
}));
/** The fixture as the stand-in tables hold it (only their columns). */
let tables: Record<string, Row[]> = {};

const catalog = CATALOG_SKILLS.map((skill) => ({
  id: skill.id,
  subject: skill.subject,
  domain: skill.domainId,
  clusters: clusterLabelsForDomain(skill.domainId as SATDomain),
}));

function callSql(args: Row) {
  const list = Object.entries(args)
    .map(([name, value]) => {
      if (value === null || value === undefined) return `${name} => null`;
      if (name === "p_only_ids")
        return `${name} => array[${(value as string[]).map((id) => `'${id}'`).join(",")}]::uuid[]`;
      if (name === "p_catalog" || name === "p_groups") return `${name} => ${json(value)}::jsonb`;
      if (typeof value === "string") return `${name} => '${value}'`;
      return `${name} => ${value}`;
    })
    .join(", ");
  return JSON.parse(psql(DATABASE, `select public.catalog_pool_rows(${list});`, "service_role"));
}

const sorted = (rows: Row[]) =>
  [...rows].sort((a, b) => {
    const key = (r: Row) => `${r.group_id}|${r.skill_id}|${(r.question as Row).id}`;
    return key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0;
  });

describe.skipIf(!target)("public.catalog_pool_rows on Postgres", () => {
  beforeAll(() => {
    psql("postgres", `drop database if exists ${DATABASE}; create database ${DATABASE};`);
    psql(DATABASE, readFileSync(path.join(ROOT, "src/test/pg/catalog-pool-schema.sql"), "utf8"));
    psql(
      DATABASE,
      readFileSync(
        path.join(ROOT, "supabase/migrations/20261204010000_catalog_pool_rows.sql"),
        "utf8"
      )
    );
    // and once more: the migration is safe to run twice
    psql(
      DATABASE,
      readFileSync(
        path.join(ROOT, "supabase/migrations/20261204010000_catalog_pool_rows.sql"),
        "utf8"
      )
    );
    const order = [
      "quiz_questions",
      "answer_choices",
      "answer_key_entries",
      "question_skills72",
      "quiz_runs",
      "quiz_run_responses",
    ];
    for (const table of order) {
      const columns = psql(
        DATABASE,
        `select string_agg(column_name, ',') from information_schema.columns
          where table_schema = 'public' and table_name = '${table}';`
      ).split(",");
      const rows = (fixture.tables[table] ?? []).map((row) =>
        Object.fromEntries(columns.filter((c) => c in row).map((c) => [c, row[c]]))
      );
      psql(
        DATABASE,
        `insert into public.${table} select * from jsonb_populate_recordset(null::public.${table}, ${json(rows)}::jsonb);`
      );
      tables[table] = rows;
    }
    // the memory twin's stand-in for public.servable (the switch is off)
    tables.quiz_questions = tables.quiz_questions.map((q) => ({
      ...q,
      servable: q.origin !== "generated",
    }));
  }, 120_000);

  afterAll(() => {
    if (target) psql("postgres", `drop database if exists ${DATABASE};`);
    tables = {};
  });

  const memory = () => memoryPoolRows(() => tables);
  const tag72 = () => [
    ...new Set(
      (tables.question_skills72 ?? [])
        .filter((s) => fixture.math.includes(s.question_id as string))
        .map((s) => s.skill_id as string)
    ),
  ];
  const cases: [string, () => Row][] = [
    [
      "whole catalog skills",
      () => ({
        p_groups: [
          { id: MATH.id, kind: "catalog" },
          { id: READING.id, kind: "catalog" },
        ],
      }),
    ],
    [
      "whole skills, Practice plan, levels 2 to 5",
      () => ({
        p_groups: [
          { id: MATH.id, kind: "catalog" },
          { id: READING.id, kind: "catalog" },
        ],
        p_min: 2,
        p_max: 5,
        p_practice_set: true,
      }),
    ],
    [
      "chosen questions",
      () => ({
        p_only_ids: [...fixture.math, ...fixture.reading.slice(0, 5)],
        p_practice_set: false,
      }),
    ],
    [
      "a sampled catalog skill, never-answered first",
      () => ({
        p_groups: [{ id: MATH.id, kind: "catalog" }],
        p_per_group: 5,
        p_from: fixture.math[9],
        p_single_key: true,
        p_student: STUDENT,
      }),
    ],
    [
      "sampled 72-skills, wrapping round",
      () => ({
        p_groups: tag72().map((id) => ({ id, kind: "tag72" })),
        p_per_group: 3,
        p_from: "ffffffff-0000-4000-8000-000000000000",
        p_scan: 4,
        p_single_key: true,
        p_student: STUDENT,
      }),
    ],
    ["whole 72-skills", () => ({ p_groups: tag72().map((id) => ({ id, kind: "tag72" })) })],
  ];

  it.each(cases)("%s: the same rows as its port", (_name, make) => {
    const args = {
      p_catalog: catalog,
      p_groups: null,
      p_only_ids: null,
      p_min: 1,
      p_max: 7,
      p_practice_set: false,
      p_per_group: null,
      p_from: null,
      p_scan: null,
      p_single_key: false,
      p_student: null,
      ...make(),
    };
    const sql = callSql(args) as Row[];
    const port = memory()(args) as Row[];
    expect(sql.length).toBeGreaterThan(0);
    expect(sorted(sql)).toEqual(sorted(port));
  });

  it("the slim evidence is the same in SQL and TypeScript", () => {
    const raw = [
      ...(tables.answer_key_entries ?? []).map((k) => k.raw_model_response),
      null,
      "text",
      [1, 2],
      { evidence: [1], kind: "k", other: 1 },
      { evidence: { question_id: null, extra: 1 }, approved_tags: null },
    ];
    const sql = JSON.parse(
      psql(
        DATABASE,
        `select jsonb_agg(public.catalog_admission_evidence(r.value) order by r.ordinality)
           from jsonb_array_elements(${json(raw)}::jsonb) with ordinality as r;`,
        "service_role"
      )
    );
    expect(sql).toEqual(raw.map(admissionEvidence));
  });

  it("only the service role may call it", () => {
    for (const role of ["anon", "authenticated"])
      expect(() => psql(DATABASE, `select public.catalog_pool_rows('[]'::jsonb);`, role)).toThrow(
        /permission denied/
      );
    expect(psql(DATABASE, `select public.catalog_pool_rows('[]'::jsonb);`, "service_role")).toBe(
      "[]"
    );
  });
});
