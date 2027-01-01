// Migration 20270102020000_ai_active_students.sql on a real Postgres: who counts as an active student, who may
// run the count, and that the file can run twice and be undone. Skipped where there is no database:
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run active-students.pg
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { dropDatabase, makeWholeDatabase, psql } from "@/test/pg/whole-database";

noteSkippedPg("active-students.pg.test.ts");
const DB = `active_students_test_${process.pid}`;
const file = (at: string) => readFileSync(path.resolve(__dirname, "../../../supabase", at), "utf8");
const MIGRATION = file("migrations/20270102020000_ai_active_students.sql");
const UNDO = file("rollbacks/20270102020000_ai_active_students.down.sql");
const count = () =>
  Number(psql(DB, "set role service_role; select public.count_active_students();"));
const person = (id: string, role = "student") =>
  psql(
    DB,
    `insert into public.users (clerk_id, role, email) values ('${id}', '${role}', '${id}@home.test');`
  );
/** A quiz with one answer given so many days ago, a blank one, or none. */
const quiz = (id: string, days: number, answer: string | null) =>
  psql(
    DB,
    `set session_replication_role = replica;
     with r as (
       insert into public.quiz_runs (student_id, kind, run_key, form, snapshots)
       values ('${id}', 'daily-ten', gen_random_uuid()::text, '{}', '[{}]')
       returning id
     )
     insert into public.quiz_run_responses (run_id, student_id, ordinal, section_key, question_id, skill_id,
       difficulty, student_answer, is_correct, response_time_seconds, answered_at)
     select id, '${id}', 0, 's', gen_random_uuid(), 'k', 1, '${answer ?? ""}', false, 1,
       now() - interval '${days} days'
     from r where ${answer !== null};`
  );
/** An answer in a full-length exam, and one in skill practice. */
const exam = (id: string, days: number, answer: string | null) =>
  psql(
    DB,
    `set session_replication_role = replica;
     insert into public.exam_responses (sitting_id, student_id, module, position, question_id, answer, updated_at)
     values (gen_random_uuid(), '${id}', 'rw1', 0, gen_random_uuid(), ${answer ? `'${answer}'` : "null"},
       now() - interval '${days} days');`
  );
const practice = (id: string, days: number) =>
  psql(
    DB,
    `set session_replication_role = replica;
     insert into public.catalog_practice_responses (session_id, student_id, ordinal, question_id, student_answer,
       is_correct, response_time_seconds, answered_at)
     values (gen_random_uuid(), '${id}', 0, gen_random_uuid(), 'A', true, 1, now() - interval '${days} days');`
  );

describe.skipIf(!process.env.CATALOG_POOL_PG)("the count of active students", () => {
  beforeAll(() => {
    makeWholeDatabase(DB);
    // as on Supabase, where the server's role is not held by row level security
    psql(DB, "alter role service_role bypassrls;");
  }, 300_000);
  afterAll(() => dropDatabase(DB));

  it("starts with no count", () => {
    expect(psql(DB, "select students is null from public.ai_active_students;")).toBe("t");
    expect(count()).toBe(0);
  });
  it("counts each student who answered something in the last seven days, once", () => {
    for (const id of [
      "user_a",
      "user_b",
      "user_c",
      "user_old",
      "user_idle",
      "user_opened",
      "user_blank",
      "user_exam",
      "user_exam_blank",
      "user_practice",
      "user_practice_old",
    ])
      person(id);
    quiz("user_a", 1, "B");
    quiz("user_a", 2, "C");
    quiz("user_b", 6, "A");
    quiz("user_old", 8, "A");
    quiz("user_opened", 1, null);
    quiz("user_blank", 1, "");
    exam("user_exam", 3, "C");
    exam("user_exam_blank", 3, null);
    practice("user_practice", 5);
    practice("user_practice_old", 9);
    psql(
      DB,
      `set session_replication_role = replica;
       insert into public.daily_challenge_answers (day, subject, student_id, question_id, student_answer, is_correct)
       values (current_date, 'math', 'user_c', gen_random_uuid(), 'A', true);`
    );
    expect(count()).toBe(5);
    expect(psql(DB, "select students from public.ai_active_students;")).toBe("5");
  });
  it("leaves out made-up people, testers, tutors and parents", () => {
    for (const id of ["dev_seed_student_mid", "test_one", "user_tester", "user_code"]) person(id);
    person("user_tutor", "tutor");
    person("user_parent", "parent");
    psql(
      DB,
      `insert into public.tester_plans (user_id, plan_id) values ('user_tester', 'pro');
       insert into public.plan_grants (user_id, plan_id, source, source_ref) values ('user_code', 'pro', 'admin', 'code:1');`
    );
    for (const id of [
      "dev_seed_student_mid",
      "test_one",
      "user_tester",
      "user_code",
      "user_tutor",
      "user_parent",
    ])
      quiz(id, 1, "B");
    expect(count()).toBe(5);
    // a plan the founder gave a real student is not a tester's
    psql(
      DB,
      `insert into public.plan_grants (user_id, plan_id, source, source_ref) values ('user_idle', 'pro', 'admin', 'gift');`
    );
    quiz("user_idle", 1, "B");
    expect(count()).toBe(6);
  });
  it("is for the server alone", () => {
    for (const role of ["anon", "authenticated"])
      expect(
        psql(
          DB,
          `select has_table_privilege('${role}', 'public.ai_active_students', 'select')
              or has_function_privilege('${role}', 'public.count_active_students()', 'execute');`
        )
      ).toBe("f");
  });
  it("runs twice with the count kept, and can be undone", () => {
    psql(DB, MIGRATION);
    expect(psql(DB, "select students from public.ai_active_students;")).toBe("6");
    psql(DB, UNDO);
    psql(DB, MIGRATION);
    expect(count()).toBe(6);
  });
});
