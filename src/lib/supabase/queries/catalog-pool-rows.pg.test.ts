// The SQL of migrations 20261204010000_catalog_pool_rows.sql, 20261204020000_catalog_pool_rows_sample.sql
// (which replaces the function's window and ranking), 20261204030000_catalog_pool_rows_gate_first.sql
// (which reads the same rows the gate first) and 20261204040000_catalog_pool_rows_gate_once.sql (which
// reads the graded-release switch once a call) on a real Postgres, held to its port in
// src/test/memory-pool-rows.ts (which catalog-pool-rows.test.ts holds to the old reads): the same rows
// for the same arguments, the same slim evidence, and only the service role may call it. Also
// 20261204050000_skill72_reachable_counts_gate_once.sql (the reachable counts view, the switch read
// once a query): the same counts as the view it replaces, with the switch off and on.
//
// Needs psql and a Postgres it may create a throwaway database on, so it runs only when
// CATALOG_POOL_PG names one, as psql arguments:
//   CATALOG_POOL_PG="-h /path/to/socket-dir -p 5499 -U postgres" npx vitest run catalog-pool-rows.pg
// It loads src/test/pg/catalog-pool-schema.sql (stand-ins for the production tables) and the
// migrations in order, then drops the database.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { clusterLabelsForDomain, type SATDomain } from "@/lib/question-bank/taxonomy";
import { catalogPoolFixture, MATH, READING } from "@/test/catalog-pool-fixture";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import { admissionEvidence } from "./catalog-pool-rows";

type Row = Record<string, unknown>;
const target = process.env.CATALOG_POOL_PG;
noteSkippedPg("catalog-pool-rows.pg.test.ts");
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

const MIGRATIONS = [
  "20261204010000_catalog_pool_rows.sql",
  "20261204020000_catalog_pool_rows_sample.sql",
  "20261204030000_catalog_pool_rows_gate_first.sql",
  "20261204040000_catalog_pool_rows_gate_once.sql",
  "20261206100000_pool_rows_tag_order.sql",
  "20261207100000_pool_rows_original_keys.sql",
];
/** Starts spread over the uuid range, for the sampled reads. */
const STARTS = Array.from(
  { length: 6 },
  (_, k) =>
    `${(k * 0x2aaaaaaa + 0x08000000).toString(16).padStart(8, "0")}-0000-4000-8000-000000000000`
);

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
    // in order, and each once more: they are safe to run twice
    for (const migration of MIGRATIONS)
      for (let pass = 0; pass < 2; pass++)
        psql(DATABASE, readFileSync(path.join(ROOT, "supabase/migrations", migration), "utf8"));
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
      "sampled Library skills, wrapping round",
      () => ({
        p_groups: tag72().map((id) => ({ id, kind: "tag72" })),
        p_per_group: 3,
        p_from: "ffffffff-0000-4000-8000-000000000000",
        p_scan: 4,
        p_single_key: true,
        p_student: STUDENT,
      }),
    ],
    ["whole Library skills", () => ({ p_groups: tag72().map((id) => ({ id, kind: "tag72" })) })],
    ...STARTS.map((from): [string, () => Row] => [
      `a sampled catalog skill and Library skills, no student, from ${from.slice(0, 8)}`,
      () => ({
        p_groups: [
          { id: MATH.id, kind: "catalog" },
          ...tag72().map((id) => ({ id, kind: "tag72" })),
        ],
        p_per_group: 3,
        p_from: from,
        p_scan: 5,
        p_single_key: true,
      }),
    ]),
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

  it("a sampled read starts where p_from says, not at the lowest ids", () => {
    const ids = (from: string) =>
      (
        callSql({
          p_catalog: catalog,
          p_groups: [{ id: MATH.id, kind: "catalog" }],
          p_per_group: 3,
          p_from: from,
          p_scan: 5,
          p_single_key: true,
        }) as Row[]
      )
        .map((r) => (r.question as Row).id as string)
        .sort();
    const samples = STARTS.map(ids);
    for (const s of samples) expect(s.length).toBeGreaterThan(0);
    expect(new Set(samples.map((s) => s.join())).size).toBeGreaterThanOrEqual(3);
    // 20261204010000 gave the same lowest ids whatever the start
    const lowest = [...fixture.math].sort().slice(0, 5);
    expect(samples.filter((s) => s.every((id) => lowest.includes(id))).length).toBeLessThanOrEqual(
      1
    );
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

  // Asked of the catalog, not by calling it as anon: on the local Supabase image (Postgres 17.6 with
  // supautils, 2026-12-03) any "permission denied for function" as anon crashes the server.
  it("only the service role may call it", () => {
    const signature =
      "public.catalog_pool_rows(jsonb, jsonb, uuid[], integer, integer, boolean, integer, uuid, integer, boolean, text)";
    const may = (role: string) =>
      psql(DATABASE, `select has_function_privilege('${role}', '${signature}', 'execute');`);
    expect(may("anon")).toBe("f");
    expect(may("authenticated")).toBe("f");
    expect(may("public")).toBe("f");
    expect(may("service_role")).toBe("t");
    expect(psql(DATABASE, `select public.catalog_pool_rows('[]'::jsonb);`, "service_role")).toBe(
      "[]"
    );
  });

  it("reads the switch once a call and lets through exactly what public.servable does: original, ungraded and graded generated rows, switch off or on", () => {
    const file = (name: string) => readFileSync(path.join(ROOT, name), "utf8");
    const source = () =>
      psql(DATABASE, `select prosrc from pg_proc where proname = 'catalog_pool_rows';`);
    const setSwitch = (on: boolean) =>
      psql(
        DATABASE,
        `update public.admin_switches set on_value = ${on} where key = 'show_graded_generated';`
      );
    const generated = (tables.quiz_questions ?? [])
      .filter((q) => q.origin === "generated")
      .map((q) => q.id as string);
    // half the generated rows ungraded: never servable, whatever the switch says
    const ungraded = generated.filter((_, n) => n % 2 === 0);
    const list = (ids: string[]) => `array[${ids.map((id) => `'${id}'`).join(",")}]::uuid[]`;
    const setTier = (tier: string | null) =>
      psql(
        DATABASE,
        `update public.quiz_questions set release_tier = ${tier ? `'${tier}'` : "null"} where id = any(${list(ungraded)});`
      );
    /** Rows where a gate disagrees with the rule as 20261202030000 wrote it. */
    const disagree = (gate: string, on: boolean) =>
      psql(
        DATABASE,
        `select count(*) from public.quiz_questions q where (${gate}) is distinct from (q.origin is distinct from 'generated' or (q.release_tier = 'graded' and ${on}));`,
        "service_role"
      );
    const calls: Row[] = [
      { p_groups: [{ id: MATH.id, kind: "catalog" }] },
      { p_groups: [{ id: MATH.id, kind: "catalog" }], p_practice_set: true, p_max: 6 },
      {
        p_groups: [
          { id: MATH.id, kind: "catalog" },
          ...tag72().map((id) => ({ id, kind: "tag72" })),
        ],
        p_per_group: 3,
        p_from: STARTS[4],
        p_scan: 6,
        p_single_key: true,
      },
      { p_only_ids: [...fixture.math, ...generated] },
    ].map((call) => ({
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
      ...call,
    }));
    const ids = (rows: Row[]) => rows.map((r) => (r.question as Row).id as string);
    /** public.servable itself, on the rows returned. */
    const allServable = (list: string[]) =>
      list.length === 0 ||
      psql(
        DATABASE,
        `select bool_and(public.servable(q)) from public.quiz_questions q where q.id = any(array[${list
          .map((id) => `'${id}'`)
          .join(",")}]::uuid[]);`,
        "service_role"
      ) === "t";
    psql(DATABASE, file(`supabase/migrations/${MIGRATIONS[3]}`));
    expect(source()).toContain(
      "public.servable_given(q, (select public.graded_generated_shown()))"
    );
    expect(source()).not.toContain("public.servable(q)");
    // the rule is written once: servable passes the switch to servable_given
    expect(
      psql(DATABASE, `select prosrc from pg_proc where proname = 'servable';`).replace(/\s+/g, " ")
    ).toContain("select public.servable_given(q, public.graded_generated_shown());");
    // like servable, only the service role may call servable_given
    for (const role of ["anon", "authenticated", "public"])
      expect(
        psql(
          DATABASE,
          `select has_function_privilege('${role}', 'public.servable_given(public.quiz_questions, boolean)', 'execute');`
        )
      ).toBe("f");
    const plain = tables.quiz_questions;
    const tiered = plain.map((q) =>
      ungraded.includes(q.id as string) ? { ...q, release_tier: null } : q
    );
    setTier(null);
    try {
      for (const on of [false, true]) {
        setSwitch(on);
        expect(disagree("public.servable(q)", on)).toBe("0");
        expect(
          disagree("public.servable_given(q, (select public.graded_generated_shown()))", on)
        ).toBe("0");
        tables.quiz_questions = tiered.map((q) => ({
          ...q,
          servable: q.origin !== "generated" || (q.release_tier === "graded" && on),
        }));
        const once = calls.map((call) => callSql(call) as Row[]);
        once.forEach((rows, n) => {
          expect(sorted(rows)).toEqual(sorted(memory()(calls[n]) as Row[]));
          expect(allServable(ids(rows))).toBe(true);
        });
        const shown = once.flatMap(ids).filter((id) => generated.includes(id));
        if (on) expect(shown.length).toBeGreaterThan(0);
        else expect(shown).toEqual([]);
        expect(shown.filter((id) => ungraded.includes(id))).toEqual([]);
        // the rollback (servable as it was, the gate as public.servable(q)) returns the same rows
        psql(
          DATABASE,
          file("supabase/rollbacks/20261204040000_catalog_pool_rows_gate_once.down.sql")
        );
        expect(source()).toContain("public.servable(q)");
        expect(
          psql(DATABASE, `select count(*) from pg_proc where proname = 'servable_given';`)
        ).toBe("0");
        expect(disagree("public.servable(q)", on)).toBe("0");
        expect(calls.map((call) => callSql(call))).toEqual(once);
        psql(DATABASE, file(`supabase/migrations/${MIGRATIONS[3]}`));
      }
    } finally {
      setSwitch(false);
      setTier("graded");
      tables.quiz_questions = plain;
    }
  }, 60_000);

  it("the reachable counts view reads the switch once a query and counts exactly what it did: original, ungraded and graded generated rows, switch off or on", () => {
    const file = (name: string) => readFileSync(path.join(ROOT, name), "utf8");
    const up = file("supabase/migrations/20261204050000_skill72_reachable_counts_gate_once.sql");
    // the view as 20261202030000_graded_release.sql made it (the test schema has no view of its own)
    const old = file(
      "supabase/rollbacks/20261204050000_skill72_reachable_counts_gate_once.down.sql"
    );
    const definition = () =>
      psql(DATABASE, `select pg_get_viewdef('public.skill72_reachable_counts'::regclass);`);
    const counts = () =>
      psql(
        DATABASE,
        // as the owner: the test schema has none of Supabase's default grants to service_role
        `select coalesce(jsonb_object_agg(skill_id, cells), '{}'::jsonb) from public.skill72_reachable_counts;`
      );
    const generatedCells = () =>
      Object.values(JSON.parse(counts()) as Record<string, { generated: boolean }[]>)
        .flat()
        .filter((cell) => cell.generated).length;
    const setSwitch = (on: boolean) =>
      psql(
        DATABASE,
        `update public.admin_switches set on_value = ${on} where key = 'show_graded_generated';`
      );
    const generated = (tables.quiz_questions ?? [])
      .filter((q) => q.origin === "generated")
      .map((q) => `'${q.id}'`);
    // half the generated rows ungraded: never counted, whatever the switch says
    const setTier = (tier: string) =>
      psql(
        DATABASE,
        `update public.quiz_questions set release_tier = ${tier} where id = any(array[${generated
          .filter((_, n) => n % 2 === 0)
          .join(",")}]::uuid[]);`
      );
    setTier("null");
    try {
      for (const on of [false, true]) {
        setSwitch(on);
        psql(DATABASE, old);
        expect(definition()).toContain("servable(q.*)");
        const before = counts();
        // safe to run twice
        psql(DATABASE, up);
        psql(DATABASE, up);
        expect(definition()).toContain("servable_given(q.*, ( SELECT graded_generated_shown()");
        expect(counts()).toBe(before);
        if (on) expect(generatedCells()).toBeGreaterThan(0);
        else expect(generatedCells()).toBe(0);
        // only the graded half is counted with the switch on
        setTier("'graded'");
        if (on) expect(counts()).not.toBe(before);
        setTier("null");
        // the rollback restores the view, and the same counts
        psql(DATABASE, old);
        expect(definition()).not.toContain("servable_given");
        expect(counts()).toBe(before);
      }
      psql(DATABASE, up);
      for (const role of ["anon", "authenticated"])
        expect(
          psql(
            DATABASE,
            `select has_table_privilege('${role}', 'public.skill72_reachable_counts', 'select');`
          )
        ).toBe("f");
    } finally {
      setSwitch(false);
      setTier("'graded'");
    }
  }, 60_000);

  it("the tag-order read gives the gate-once rows for every window; its rollback restores that definition", () => {
    const file = (name: string) => readFileSync(path.join(ROOT, name), "utf8");
    const source = () =>
      psql(DATABASE, `select prosrc from pg_proc where proname = 'catalog_pool_rows';`);
    psql(DATABASE, file(`supabase/migrations/${MIGRATIONS[4]}`));
    const windows = STARTS.flatMap((from) =>
      [
        [{ id: MATH.id, kind: "catalog" }],
        [
          { id: MATH.id, kind: "catalog" },
          { id: READING.id, kind: "catalog" },
        ],
        tag72().map((id) => ({ id, kind: "tag72" })),
      ].flatMap((groups) => [
        { p_catalog: catalog, p_groups: groups, p_per_group: 3, p_from: from, p_scan: 5 },
        {
          p_catalog: catalog,
          p_groups: groups,
          p_per_group: 2,
          p_from: from,
          p_single_key: true,
          p_student: STUDENT,
          p_practice_set: true,
          p_max: 6,
        },
      ])
    );
    const calls = [
      ...windows,
      { p_catalog: catalog, p_groups: [{ id: MATH.id, kind: "catalog" }] },
      { p_catalog: catalog, p_only_ids: [...fixture.math, ...fixture.reading] },
    ];
    expect(source()).toContain("u.question_id");
    const tagOrder = calls.map(callSql);
    expect(tagOrder.some((rows) => rows.length > 0)).toBe(true);
    psql(DATABASE, file("supabase/rollbacks/20261206100000_pool_rows_tag_order.down.sql"));
    expect(source()).not.toContain("u.question_id");
    expect(calls.map(callSql)).toEqual(tagOrder);
    psql(DATABASE, file(`supabase/migrations/${MIGRATIONS[4]}`));
    expect(calls.map(callSql)).toEqual(tagOrder);
  }, 60_000);

  it("the gate-first read gives the sample fix's rows; its rollback restores that definition", () => {
    const file = (name: string) => readFileSync(path.join(ROOT, name), "utf8");
    const source = () =>
      psql(DATABASE, `select prosrc from pg_proc where proname = 'catalog_pool_rows';`);
    const settings = () =>
      psql(
        DATABASE,
        `select array_to_string(proconfig, ' ') from pg_proc where proname = 'catalog_pool_rows';`
      );
    const calls = [
      { p_catalog: catalog, p_groups: [{ id: MATH.id, kind: "catalog" }] },
      {
        p_catalog: catalog,
        p_groups: [{ id: MATH.id, kind: "catalog" }],
        p_practice_set: true,
        p_max: 6,
      },
      {
        p_catalog: catalog,
        p_groups: [{ id: MATH.id, kind: "catalog" }],
        p_per_group: 3,
        p_from: STARTS[2],
        p_scan: 5,
        p_single_key: true,
      },
      { p_catalog: catalog, p_only_ids: [...fixture.math, ...fixture.reading] },
    ];
    expect(source()).toContain("gated as");
    expect(settings()).toContain("jit=off");
    const gateFirst = calls.map(callSql);
    psql(DATABASE, file("supabase/rollbacks/20261204030000_catalog_pool_rows_gate_first.down.sql"));
    expect(source()).not.toContain("gated as");
    expect(source()).toContain("a.pos, a.question_id");
    // the definition before takes seconds a call on this small bank where the gate first takes tens
    // of milliseconds (hence the long timeout)
    expect(calls.map(callSql)).toEqual(gateFirst);
    psql(DATABASE, file(`supabase/migrations/${MIGRATIONS[2]}`));
    expect(source()).toContain("gated as");
    expect(calls.map(callSql)).toEqual(gateFirst);
  }, 60_000);

  it("the sample fix's rollback restores the first definition, grants kept, and it applies again", () => {
    const sampled = {
      p_catalog: catalog,
      p_groups: [{ id: MATH.id, kind: "catalog" }],
      p_per_group: 3,
      p_from: STARTS[3],
      p_scan: 5,
      p_single_key: true,
    };
    const fixed = callSql(sampled);
    const file = (name: string) => readFileSync(path.join(ROOT, name), "utf8");
    psql(DATABASE, file("supabase/rollbacks/20261204020000_catalog_pool_rows_sample.down.sql"));
    expect(
      psql(
        DATABASE,
        `select has_function_privilege('anon', 'public.catalog_pool_rows(jsonb, jsonb, uuid[], integer, integer, boolean, integer, uuid, integer, boolean, text)', 'execute');`
      )
    ).toBe("f");
    const before = psql(
      DATABASE,
      `select prosrc from pg_proc where proname = 'catalog_pool_rows';`
    );
    expect(before).toContain("order by (n.question_id is not null), a.question_id");
    psql(DATABASE, file(`supabase/migrations/${MIGRATIONS[1]}`));
    expect(callSql(sampled)).toEqual(fixed);
  });
});
