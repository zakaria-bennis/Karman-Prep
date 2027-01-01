// supabase/migrations/20270101010000_question_past.sql on a real Postgres: a quiz is shown each question as it
// was when the quiz was started, whatever was changed in the bank since.
//
// Runs only when CATALOG_POOL_PG names a Postgres it may create a throwaway database on, as psql arguments:
//   CATALOG_POOL_PG="-h /path/to/socket-dir -p 5499 -U postgres" npx vitest run question-past.pg
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const target = process.env.CATALOG_POOL_PG;
noteSkippedPg("question-past.pg.test.ts");
const ROOT = path.resolve(__dirname, "../../..");
const DATABASE = `question_past_test_${process.pid}`;
const file = (name: string) => readFileSync(path.join(ROOT, name), "utf8");
const MIGRATION = "supabase/migrations/20270101010000_question_past.sql";
const ROLLBACK = "supabase/rollbacks/20270101010000_question_past.down.sql";

function psql(database: string, sql: string) {
  const args = [...target!.split(/\s+/).filter(Boolean), "-d", database, "-X", "-q", "-At"];
  const run = spawnSync("psql", [...args, "-v", "ON_ERROR_STOP=1"], {
    input: sql,
    encoding: "utf8",
  });
  if (run.status !== 0) throw new Error(run.stderr || `psql failed (${run.status})`);
  return run.stdout.trim();
}
const sql = (text: string) => psql(DATABASE, text);

const TEXTS =
  "node_id question_text question_type difficulty answer_format hint image_url image_alt subject domain topic_cluster passage_intro passage passage_a passage_b figure_kind figure_svg correct_answer explanation_text desmos_strategy source_provider source_document_id source_provider_version_id source_version source_section source_module publish_status".split(
    " "
  );
const JSONS =
  "figure_table_data figure_chart_data figure_geometry_data figure_spec explanation_per_choice explanation_figure explanation_parts".split(
    " "
  );
const SETUP = `
do $$ declare r text; begin
  foreach r in array array['service_role', 'anon', 'authenticated'] loop
    if not exists (select 1 from pg_roles where rolname = r) then execute 'create role ' || r; end if;
  end loop;
end $$;
create table public.quiz_questions (id uuid primary key, difficulty_level int, display_order int, numeric_tolerance numeric,
  source_page int, source_question_number int, practice_plan boolean,
  ${TEXTS.map((c) => `${c} text`).join(", ")}, ${JSONS.map((c) => `${c} jsonb`).join(", ")});
create table public.answer_choices (id uuid primary key, question_id uuid references public.quiz_questions on delete cascade,
  letter text, choice_text text, choice_table_data jsonb, choice_figure_spec jsonb);
create table public.quiz_runs (id uuid primary key, student_id text, snapshots jsonb, started_at timestamptz,
  kind text default 'practice-set', form jsonb default '{}', completed_at timestamptz);
create table public.quiz_run_responses (run_id uuid, question_id uuid, ordinal int, student_id text,
  answered_at timestamptz default now());
create table public.student_skill_levels (student_id text, skill_id text, level int, run int, answered int,
  last_practiced_at timestamptz);
create table public.catalog_practice_sessions (id uuid primary key, student_id text);`;

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const Q = id(1);
/** What a quiz begun at `at` is shown of the question: its words, key, explanation and choices. */
const shown = (at: string) =>
  sql(`select concat_ws('|', q ->> 'question_text', q ->> 'correct_answer', q ->> 'explanation_text',
      (select string_agg(c ->> 'choice_text', ',') from jsonb_array_elements(q -> 'answer_choices') c))
    from (select public.questions_as_asked(array['${Q}']::uuid[], array[${at}]::timestamptz[]) -> 0 -> 'question' as q) x`);
const past = () => Number(sql("select count(*) from public.question_past"));
const BEFORE = "now() - interval '1 hour'";

describe.skipIf(!target)("question_past on Postgres", () => {
  beforeAll(() => {
    psql("postgres", `create database ${DATABASE}`);
    sql(SETUP);
    sql(file(MIGRATION));
    // safe to run twice
    sql(file(MIGRATION));
  });
  afterAll(() => psql("postgres", `drop database if exists ${DATABASE}`));
  beforeEach(() =>
    sql(`truncate public.quiz_questions, public.answer_choices, public.question_past, public.quiz_runs, public.quiz_run_responses;
      insert into public.quiz_questions (id, question_text, correct_answer, explanation_text, publish_status)
      values ('${Q}', 'Old words', 'A', 'Old reason', 'publish_ready');
      insert into public.answer_choices values ('${id(11)}', '${Q}', 'A', 'one'), ('${id(12)}', '${Q}', 'B', 'two');`)
  );

  it("shows an unchanged question from the bank and keeps nothing", () => {
    expect(shown(BEFORE)).toBe("Old words|A|Old reason|one,two");
    expect(past()).toBe(0);
  });

  it("shows a quiz the question it asked, and a later quiz the new one", () => {
    sql(`update public.quiz_questions set question_text = 'New words', correct_answer = 'B'`);
    sql(`update public.answer_choices set choice_text = 'uno' where letter = 'A'`);
    expect(shown(BEFORE)).toBe("Old words|A|Old reason|one,two");
    expect(shown("now()")).toBe("New words|B|Old reason|uno,two");
  });

  it("keeps one version for a change made in one go", () => {
    sql(`begin; update public.answer_choices set choice_text = choice_text || '!';
      update public.quiz_questions set question_text = 'New words'; commit;`);
    expect(past()).toBe(1);
    expect(shown(BEFORE)).toBe("Old words|A|Old reason|one,two");
  });

  it("keeps nothing for a better explanation or a change no student sees", () => {
    sql(`update public.quiz_questions set explanation_text = 'New reason', practice_plan = true`);
    expect(past()).toBe(0);
    expect(shown(BEFORE)).toBe("Old words|A|New reason|one,two");
  });

  it("keeps nothing of a question no quiz could have asked", () => {
    sql(`update public.quiz_questions set publish_status = 'draft'`);
    sql(`update public.quiz_questions set question_text = 'New words'`);
    expect(past()).toBe(0);
  });

  it("still shows one that was taken out of the bank", () => {
    sql("delete from public.quiz_questions");
    expect(shown(BEFORE)).toBe("Old words|A|Old reason|one,two");
  });

  it("gives an answer its run, its answers and the question, to that student alone", () => {
    sql(`insert into public.quiz_runs values ('${id(900)}', 'me', '[{"q":"${Q}","k":"s","d":3}]', now());
      insert into public.quiz_run_responses values ('${id(900)}', '${id(2)}', 1), ('${id(900)}', '${id(3)}', 0);`);
    const read = (who: string) =>
      sql(`select r ->> 'student_id', r #>> '{question,question_text}', r #>> '{answers,0,question_id}'
        from public.run_with_question('${id(900)}', '${who}', '${Q}') r where r is not null`);
    expect(read("me")).toBe(`me|Old words|${id(3)}`);
    expect(read("other")).toBe("");
  });

  it("gives what an answer is checked against: levels, pace, and what was seen before", () => {
    const min = (n: number) => `now() - interval '${n} minutes'`;
    sql(`insert into public.quiz_runs (id, student_id, snapshots, started_at, kind, form, completed_at) values
        ('${id(900)}', 'me', '[{"q":"${Q}"},{"student":{"id":"${id(2)}"}}]', now(), 'practice-set', '{"adaptive":{}}', null),
        ('${id(901)}', 'me', '[]', now(), 'daily-ten', '{"grading":"instant"}', now()),
        ('${id(902)}', 'me', '[]', now(), 'time-trial', '{}', now()),
        ('${id(903)}', 'me', '[]', now(), 'practice-set', '{"grading":"end"}', now()),
        ('${id(904)}', 'other', '[]', now(), 'daily-ten', '{}', now());
      insert into public.quiz_run_responses values
        ('${id(901)}', '${id(2)}', 0, 'me', ${min(50)}), ('${id(901)}', '${id(2)}', 1, 'me', ${min(10)}),
        ('${id(901)}', '${id(5)}', 2, 'me', now()), ('${id(901)}', '${id(6)}', 3, 'me', ${min(70)}),
        ('${id(902)}', '${id(7)}', 0, 'me', now()), ('${id(903)}', '${id(8)}', 0, 'me', now()),
        ('${id(904)}', '${Q}', 0, 'other', now());
      truncate public.student_skill_levels;
      insert into public.student_skill_levels values ('me', 'circles', 4, 1, 9, null), ('other', 'circles', 2, 1, 9, null);`);
    const read = (run: number) =>
      JSON.parse(sql(`select public.run_with_question('${id(run)}', 'me', '${Q}')`));
    const open = read(900);
    // not the hour-old one, nor what was handed in all at once, nor another student's
    expect(open.pace).toEqual([1, 2, 3]);
    expect(open.levels).toEqual([
      { skill_id: "circles", level: 4, run: 1, answered: 9, last_practiced_at: null },
    ]);
    // only what this run may ask, at its latest
    expect(Object.keys(open.seen)).toEqual([id(2)]);
    expect(Date.now() - Date.parse(open.seen[id(2)])).toBeLessThan(11 * 60_000);
    expect(read(901).seen).toBeNull();
  });

  it("lists the answered questions of a newer run and of an older one alike", () => {
    const whole = {
      binding: { catalogSkillId: "s" },
      student: { id: Q, difficulty_level: 3 },
      answer: {},
    };
    sql(`insert into public.quiz_runs values
        ('${id(900)}', 'me', '[{"q":"${Q}","k":"s","d":3},{"q":"${id(2)}","k":"s","d":1}]', now()),
        ('${id(901)}', 'me', '${JSON.stringify([whole, null, { student: { id: id(2) } }])}', now());
      insert into public.quiz_run_responses values ('${id(900)}', '${Q}', 0), ('${id(901)}', '${Q}', 0);`);
    const rows = sql("select public.answered_cards(r) from public.quiz_runs r order by id").split(
      "\n"
    );
    expect(rows.map((r) => JSON.parse(r))).toEqual([
      [{ q: Q, k: "s", d: 3 }],
      [{ q: Q, k: "s", d: 3, whole: true }],
    ]);
  });

  it("is closed to everyone but the server", () => {
    for (const role of ["anon", "authenticated"])
      for (const f of [
        "questions_as_asked(uuid[], timestamptz[])",
        "run_with_question(uuid, text, uuid)",
        "answered_cards(public.quiz_runs)",
      ])
        expect(sql(`select has_function_privilege('${role}', 'public.${f}', 'execute')`)).toBe("f");
  });

  it("is undone whole", () => {
    sql(file(ROLLBACK));
    sql("update public.quiz_questions set question_text = 'Edited'");
    expect(sql("select to_regclass('public.question_past') is null")).toBe("t");
    sql(file(MIGRATION));
  });
});
