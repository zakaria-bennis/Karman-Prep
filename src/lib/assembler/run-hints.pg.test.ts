// Migration 20261225120000_quiz_run_hints.sql on a real Postgres: a hint is noted only on the student's own
// open run, and a count never goes down. In a throwaway database, dropped afterwards. Either:
//   PG_DOCKER_CONTAINER=supabase_db_karman-local npx vitest run run-hints.pg
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run run-hints.pg
// Invented students, runs and question ids.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";

const container = process.env.PG_DOCKER_CONTAINER;
const target = process.env.CATALOG_POOL_PG ?? (container ? "-U postgres" : undefined);
if (!container) noteSkippedPg("run-hints.pg.test.ts");

const DATABASE = `run_hints_test_${process.pid}`;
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
const run = (sql: string) => psql(DATABASE, sql);

const file = (name: string) =>
  readFileSync(path.resolve(__dirname, "../../../supabase", name), "utf8");
const RUN = "00000000-0000-4000-8000-0000000000f1";
const [Q1, Q2] = ["a1", "a2"].map((n) => `00000000-0000-4000-8000-0000000000${n}`);
const note = (count: number, q = Q1, student = "kid") =>
  run(`select note_hint_taken('${student}', '${RUN}', '${q}', ${count})`);
const kept = () => JSON.parse(run("select hints_taken from quiz_runs"));

describe.skipIf(!target)("the hints opened in a run", () => {
  beforeAll(() => {
    psql("postgres", `create database ${DATABASE}`);
    run(`do $$ begin
           if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
           if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
           if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
         end $$;
         create table public.quiz_runs (id uuid primary key, student_id text, completed_at timestamptz);
         insert into quiz_runs values ('${RUN}', 'kid', null);
         ${file("migrations/20261225120000_quiz_run_hints.sql")}`);
  });
  afterAll(() => {
    psql("postgres", `drop database if exists ${DATABASE} with (force)`);
  });
  beforeEach(() => {
    run("update quiz_runs set hints_taken = '{}', completed_at = null");
  });

  it("a count goes up and never down, and never past three", () => {
    expect(kept()).toEqual({});
    expect(note(2)).toBe("t");
    note(1);
    note(1, Q2);
    expect(kept()).toEqual({ [Q1]: 2, [Q2]: 1 });
    note(9);
    expect(kept()[Q1]).toBe(3);
  });

  it("notes nothing for someone else, or on a finished run", () => {
    expect(note(1, Q1, "other")).toBe("f");
    run("update quiz_runs set completed_at = now()");
    expect(note(1)).toBe("f");
    expect(kept()).toEqual({});
  });

  it("students cannot call it, and it can be run again and rolled back", () => {
    const may = (role: string) =>
      run(
        `select has_function_privilege('${role}', 'public.note_hint_taken(text, uuid, uuid, integer)', 'execute')`
      );
    expect([may("anon"), may("authenticated"), may("service_role")]).toEqual(["f", "f", "t"]);
    run(file("migrations/20261225120000_quiz_run_hints.sql"));
    run(file("rollbacks/20261225120000_quiz_run_hints.down.sql"));
    run(file("migrations/20261225120000_quiz_run_hints.sql"));
    expect(note(1)).toBe("t");
  });
});
