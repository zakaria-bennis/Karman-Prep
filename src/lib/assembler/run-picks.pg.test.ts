// Migration 20261222208200_quiz_run_picks.sql on a real Postgres: an answer of a timed section is kept
// only for the student's own run under way, and an older one never replaces a newer (reliability A10).
// In a throwaway database, dropped afterwards. Either:
//   PG_DOCKER_CONTAINER=supabase_db_karman-local npx vitest run run-picks.pg
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run run-picks.pg
// Invented students, runs and question ids.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";

const container = process.env.PG_DOCKER_CONTAINER;
const target = process.env.CATALOG_POOL_PG ?? (container ? "-U postgres" : undefined);
if (!container) noteSkippedPg("run-picks.pg.test.ts");

const DATABASE = `run_picks_test_${process.pid}`;
function psql(database: string, sql: string) {
  const args = [
    ...target!.split(/\s+/).filter(Boolean),
    ...["-d", database, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"],
  ];
  const [cmd, all] = container
    ? ["docker", ["exec", "-i", container, "psql", ...args]]
    : ["psql", args];
  const out = spawnSync(cmd, all, { input: sql, encoding: "utf8" });
  if (out.status !== 0) throw new Error(out.stderr || `psql failed (${out.status})`);
  return out.stdout.trim();
}
const file = (name: string) =>
  readFileSync(path.resolve(__dirname, "../../../supabase", name), "utf8");
const run = (sql: string) => psql(DATABASE, sql);

const RUN = "00000000-0000-4000-8000-0000000000f1";
const Q1 = "00000000-0000-4000-8000-0000000000a1";
const STRAY = "00000000-0000-4000-8000-0000000000ff";
const form = (over: object = {}) =>
  JSON.stringify({ grading: "end", sections: [{ seconds: 900, questionIds: [Q1] }], ...over });
/** Minutes ago, as the student's device sends it. */
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const save = (answer: string | null, minutesAgo: number, { student = "kid", q = Q1 } = {}) =>
  run(
    `select save_run_picks('${student}', '${RUN}', '${JSON.stringify([
      { question_id: q, answer, answered_at: ago(minutesAgo) },
    ])}'::jsonb, 5)`
  );
const kept = () => run("select coalesce(answer, '-') from quiz_run_picks");

describe.skipIf(!target)("the answers of a timed section under way", () => {
  beforeAll(() => {
    psql("postgres", `create database ${DATABASE}`);
    run(`do $$ begin
           if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
           if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
           if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
         end $$;
         create table public.quiz_runs (id uuid primary key, student_id text, kind text, scope text,
           form jsonb, started_at timestamptz, completed_at timestamptz);
         create table public.quiz_run_responses (run_id uuid, question_id uuid);
         ${file("migrations/20261222208200_quiz_run_picks.sql")}
         ${file("migrations/20270101050000_picks_end_at_grading.sql")}`);
  });
  afterAll(() => {
    psql("postgres", `drop database if exists ${DATABASE} with (force)`);
  });
  beforeEach(() => {
    run(`delete from quiz_run_responses; delete from quiz_runs;
         insert into quiz_runs values ('${RUN}', 'kid', 'time-trial', 'math', '${form()}',
                                       now() - interval '10 minutes', null)`);
  });

  it("keeps the one given last, whichever arrives last", () => {
    expect(save("A", 8)).toBe("t");
    expect(save("B", 2)).toBe("t");
    expect(save("A", 8)).toBe("t");
    expect(kept()).toBe("B");
    save(null, 1);
    expect(kept()).toBe("-");
  });

  it("a clock ahead of the server's counts as now", () => {
    save("A", -30);
    expect(run("select answered_at <= now() from quiz_run_picks")).toBe("t");
  });

  it("keeps nothing for someone else, or for a question that is not in the run", () => {
    expect(save("A", 1, { student: "other" })).toBe("f");
    save("A", 1, { q: STRAY });
    expect(kept()).toBe("");
  });

  it("keeps nothing once it is over, set aside, or before Start", () => {
    const still = run("select to_json(r) from quiz_runs r");
    for (const change of [
      "completed_at = now()",
      "scope = 'abandoned:math'",
      "started_at = now() - interval '15 minutes 6 seconds'",
      `form = '${form({ waiting: true })}'`,
      `form = '${form({ grading: "instant" })}'`,
    ]) {
      run(`update quiz_runs set ${change}`);
      expect(save("A", 1), change).toBe("f");
      run(
        `update quiz_runs r set (scope, form, started_at, completed_at) =
           (select scope, form, started_at, completed_at
              from json_populate_record(null::quiz_runs, '${still}'))`
      );
    }
    expect(kept()).toBe("");
    // the grace: an answer given at 0:00, still on its way
    run("update quiz_runs set started_at = now() - interval '15 minutes 3 seconds'");
    expect(save("A", 0)).toBe("t");
    // a psql process for each step: slow on a busy machine
  }, 30_000);

  it("says no once the question is graded or handed in blank, and keeps the next module's", () => {
    const Q2 = "00000000-0000-4000-8000-0000000000a2";
    const both = { sections: [{ seconds: 900, questionIds: [Q1] }, { questionIds: [Q2] }] };
    run(`update quiz_runs set form = '${form(both)}'`);
    expect(save("A", 3)).toBe("t");
    run(`insert into quiz_run_responses values ('${RUN}', '${Q1}')`);
    expect(save("B", 1)).toBe("f");
    expect(kept()).toBe("A");
    expect(save("C", 1, { q: Q2 })).toBe("t");
    run(`delete from quiz_run_responses;
         update quiz_runs set form = '${form({ ...both, blank: [Q1] })}'`);
    expect(save("B", 1)).toBe("f");
    expect(kept()).toBe("A\nC");
    // undone, it is as it was; and it can be run again
    run(file("rollbacks/20270101050000_picks_end_at_grading.down.sql"));
    expect(save("B", 1)).toBe("t");
    run(file("migrations/20270101050000_picks_end_at_grading.sql"));
  }, 30_000);

  it("is for the service role only", () => {
    const can = (role: string) =>
      run(
        `select has_function_privilege('${role}', 'public.save_run_picks(text, uuid, jsonb, integer)', 'execute')
             or has_table_privilege('${role}', 'public.quiz_run_picks', 'select')`
      );
    expect([can("service_role"), can("anon"), can("authenticated")]).toEqual(["t", "f", "f"]);
  });
});
