// supabase/migrations/20261231160000_light_past_questions.sql on a real Postgres: the light list names the same
// copies as public.answered_snapshots does, and a copy is handed over only for a question the named student
// answered in that sitting. Runs as answered-snapshots.pg.test.ts does.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const target = process.env.CATALOG_POOL_PG;
noteSkippedPg("light-past-questions.pg.test.ts");
const ROOT = path.resolve(__dirname, "../../..");
const DATABASE = `light_past_questions_test_${process.pid}`;
const work = target ? mkdtempSync(path.join(tmpdir(), "light-past-questions-")) : "";
const MIGRATION = "supabase/migrations/20261231160000_light_past_questions.sql";
const ROLLBACK = "supabase/rollbacks/20261231160000_light_past_questions.down.sql";

function psql(database: string, sql: string, role?: string) {
  const file = path.join(work, "run.sql");
  writeFileSync(file, `${role ? `set role ${role};\n` : ""}${sql}`);
  const args = [...target!.split(/\s+/).filter(Boolean), "-d", database, "-X", "-q", "-At"];
  const run = spawnSync("psql", [...args, "-v", "ON_ERROR_STOP=1", "-f", file], {
    encoding: "utf8",
    maxBuffer: 1 << 26,
  });
  if (run.status !== 0) throw new Error(run.stderr || `psql failed (${run.status})`);
  return run.stdout.trim();
}

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const RUN = id(900);
const SESSION = id(901);
/** A frozen copy as the Mistake Log checks it: has `student` and `answer`. */
const frozen = (n: number, extra: Record<string, unknown> = {}) => ({
  student: { id: id(n), question_text: `Invented question ${n}` },
  answer: { correctAnswer: "A" },
  review: { explanation_text: `Invented explanation ${n}` },
  ...extra,
});
// ten entries kept; answered: 3, 7, 1, 9. Question 7 has two copies; one entry is not a frozen copy
// at all, and question 9's has no answer part
const SNAPSHOTS = [
  frozen(1),
  frozen(2),
  frozen(3),
  { note: "not a frozen copy" },
  frozen(4),
  frozen(7, { binding: { catalogSkillId: "first" } }),
  frozen(5),
  { student: { id: id(9) } },
  frozen(7, { binding: { catalogSkillId: "second" } }),
  frozen(8),
];
const ANSWERED = [3, 7, 1, 9].map(id);
const json = (value: unknown) => `$json$${JSON.stringify(value)}$json$::jsonb`;
const uuids = (list: string[]) => `array[${list.map((a) => `'${a}'`).join(",")}]::uuid[]`;

const SETUP = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
create table public.quiz_runs (id uuid primary key, student_id text, snapshots jsonb);
create table public.quiz_run_responses (run_id uuid, question_id uuid);
create table public.catalog_practice_sessions (id uuid primary key, student_id text, snapshots jsonb);
create table public.catalog_practice_responses (session_id uuid, question_id uuid);
grant usage on schema public to service_role, anon, authenticated;
grant select on all tables in schema public to service_role;
insert into public.quiz_runs values
  ('${RUN}', 'user_a', ${json(SNAPSHOTS)}),
  ('${id(902)}', 'user_a', null),
  ('${id(903)}', 'user_a', ${json({ not: "a list" })}),
  ('${id(904)}', 'user_a', ${json(SNAPSHOTS)});
insert into public.catalog_practice_sessions values ('${SESSION}', 'user_a', ${json(SNAPSHOTS)});
insert into public.quiz_run_responses select '${RUN}', unnest(${uuids(ANSWERED)});
insert into public.quiz_run_responses values ('${id(902)}', '${id(1)}'), ('${id(903)}', '${id(1)}');
insert into public.catalog_practice_responses values ('${SESSION}', '${id(2)}'), ('${SESSION}', '${id(8)}');
`;

describe.skipIf(!target)("the light list of past questions on Postgres", () => {
  beforeAll(() => {
    psql("postgres", `drop database if exists ${DATABASE}; create database ${DATABASE};`);
    psql(DATABASE, SETUP);
    psql(
      DATABASE,
      readFileSync(
        path.join(ROOT, "supabase/migrations/20261204060000_answered_snapshots.sql"),
        "utf8"
      )
    );
    // safe to run twice
    psql(DATABASE, readFileSync(path.join(ROOT, MIGRATION), "utf8"));
    psql(DATABASE, readFileSync(path.join(ROOT, MIGRATION), "utf8"));
  }, 60_000);

  afterAll(() => {
    if (target) psql("postgres", `drop database if exists ${DATABASE};`);
  });

  type Copy = { student: { id: string }; answer?: unknown; binding?: { catalogSkillId?: string } };
  const column = (name: string, table: string, row: string) =>
    JSON.parse(
      psql(
        DATABASE,
        `select public.${name}(r) from public.${table} r where r.id = '${row}';`,
        "service_role"
      )
    ) as Copy[];

  it("names every copy the whole list holds, in the same order, with its skill and nothing else", () => {
    for (const [table, row] of [
      ["quiz_runs", RUN],
      ["catalog_practice_sessions", SESSION],
    ]) {
      const whole = column("answered_snapshots", table, row).filter((c) => "answer" in c);
      const stubs = column("answered_stubs", table, row);
      expect(whole.length).toBeGreaterThan(1);
      expect(stubs).toEqual(
        whole.map((c) => ({
          student: { id: c.student.id },
          answer: {},
          binding: { catalogSkillId: c.binding?.catalogSkillId ?? null },
        }))
      );
    }
    for (const empty of [902, 903, 904])
      expect(column("answered_stubs", "quiz_runs", id(empty))).toEqual([]);
  });

  const copies = (student: string, sittings: string[], questions: string[]) =>
    psql(
      DATABASE,
      `select sitting_id || ' ' || (copy #>> '{student,id}')
       from public.past_question_copies('${student}', ${uuids(sittings)}, ${uuids(questions)});`,
      "service_role"
    )
      .split("\n")
      .filter(Boolean);

  it("hands over the copies asked for, only from the student's own sittings and only those answered", () => {
    expect(copies("user_a", [RUN], [id(3)])).toEqual([`${RUN} ${id(3)}`]);
    expect(copies("user_a", [RUN, SESSION], [id(1), id(2), id(8)]).sort()).toEqual([
      `${RUN} ${id(1)}`,
      `${SESSION} ${id(2)}`,
      `${SESSION} ${id(8)}`,
    ]);
    // kept by the run and never answered in it; another student's; a list that is no list
    expect(copies("user_a", [RUN], [id(5)])).toEqual([]);
    expect(copies("user_b", [RUN, SESSION], [id(1), id(2)])).toEqual([]);
    expect(copies("user_a", [id(902), id(903)], [id(1)])).toEqual([]);
  });

  it("only the service role may call them, and the rollback removes them all", () => {
    for (const call of [
      "answered_stubs(public.quiz_runs)",
      "answered_stubs(public.catalog_practice_sessions)",
      "past_question_copies(text, uuid[], uuid[])",
    ])
      for (const [role, may] of [
        ["service_role", "t"],
        ["anon", "f"],
        ["authenticated", "f"],
        ["public", "f"],
      ])
        expect(
          psql(DATABASE, `select has_function_privilege('${role}', 'public.${call}', 'execute');`)
        ).toBe(may);
    psql(DATABASE, readFileSync(path.join(ROOT, ROLLBACK), "utf8"));
    expect(
      psql(
        DATABASE,
        `select count(*) from pg_proc where proname in ('answered_stubs', 'past_question_copies');`
      )
    ).toBe("0");
    psql(DATABASE, readFileSync(path.join(ROOT, MIGRATION), "utf8"));
  });
});
