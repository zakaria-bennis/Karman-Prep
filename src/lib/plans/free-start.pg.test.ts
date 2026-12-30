// Migration 20261230120000_school_fresh_free.sql on a real Postgres: a student's one fresh start on Free when
// their school's time ends. In a throwaway database, dropped afterwards:
//   PG_DOCKER_CONTAINER=supabase_db_karman-local npx vitest run free-start.pg
// Invented students and schools.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";

const container = process.env.PG_DOCKER_CONTAINER;
if (!container) noteSkippedPg("free-start.pg.test.ts");
const DATABASE = `free_start_test_${process.pid}`;
function psql(database: string, sql: string) {
  const args = ["-U", "postgres", "-d", database, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
  const out = spawnSync("docker", ["exec", "-i", container!, "psql", ...args], {
    input: sql,
    encoding: "utf8",
  });
  if (out.status !== 0) throw new Error(out.stderr || `psql failed (${out.status})`);
  return out.stdout.trim();
}
const run = (sql: string) => psql(DATABASE, sql);
const NAME = "20261230120000_school_fresh_free";
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** Days from now, as SQL. */
const at = (days: number | null) => (days === null ? "null" : `now() + interval '${days} days'`);
const seat = (o: { school?: number; ends: number; joined: number; left?: number }) => {
  const school = id(o.school ?? 1);
  run(`insert into schools (id) values ('${school}') on conflict do nothing;
    insert into school_seats values ('${school}', '${id(9)}', ${at(o.joined)}, ${at(o.left ?? null)});
    insert into plan_grants (user_id, source, source_ref, expires_at)
      values ('kid', 'school', '${school}', ${at(o.ends)}) on conflict do nothing;`);
};
/** Days since the fresh start, or "" for none. */
const from = () =>
  run("select round(extract(epoch from now() - free_questions_from('kid')) / 86400)");

describe.skipIf(!container)("the fresh start on Free", () => {
  beforeAll(() => {
    psql("postgres", `create database ${DATABASE}`);
    run(`create table users (id uuid, clerk_id text);
      create table schools (id uuid primary key, billing_status text default 'free_year');
      create table school_seats (school_id uuid, student_user_id uuid, joined_at timestamptz, removed_at timestamptz);
      create table plan_grants (id uuid default gen_random_uuid(), user_id text, source text, source_ref text,
        expires_at timestamptz, revoked_at timestamptz, unique (source, source_ref, user_id));
      insert into users values ('${id(9)}', 'kid');
      ${readFileSync(`supabase/migrations/${NAME}.sql`, "utf8")}`);
  });
  afterAll(() => {
    psql("postgres", `drop database if exists ${DATABASE} with (force)`);
  });
  beforeEach(() => {
    run("truncate schools, school_seats, plan_grants");
  });

  it("is the day the school's time ended", () => {
    seat({ ends: -5, joined: -100 });
    expect(from()).toBe("5");
  });
  it("is none without a school, while its time goes on, or while it renews", () => {
    expect(from()).toBe("");
    seat({ ends: 5, joined: -100 });
    expect(from()).toBe("");
    run(
      `update plan_grants set expires_at = ${at(-1)}; update schools set billing_status = 'active'`
    );
    expect(from()).toBe("");
  });
  it("is none for a student who joined after the end, or had left before it", () => {
    seat({ ends: -5, joined: -2 });
    expect(from()).toBe("");
    run("truncate schools, school_seats, plan_grants");
    seat({ ends: -5, joined: -100, left: -20 });
    expect(from()).toBe("");
    // and coming back with the class's code changes nothing
    seat({ ends: -5, joined: -1 });
    expect(from()).toBe("");
  });
  it("is given once: not by leaving and joining again, a later end, or a second school", () => {
    seat({ ends: -50, joined: -100 });
    expect(from()).toBe("50");
    run("update school_seats set removed_at = now(); update plan_grants set revoked_at = now()");
    seat({ ends: -50, joined: 0 });
    expect(from()).toBe("50");
    run(`update plan_grants set expires_at = ${at(-3)}, revoked_at = null`);
    seat({ school: 2, ends: -1, joined: -40 });
    expect(from()).toBe("50");
    expect(run("select count(*) from plan_grants where fresh_free_at is not null")).toBe("1");
  });
  it("can be undone and put back", () => {
    run(readFileSync(`supabase/rollbacks/${NAME}.down.sql`, "utf8"));
    run(readFileSync(`supabase/migrations/${NAME}.sql`, "utf8"));
    seat({ ends: -5, joined: -100 });
    expect(from()).toBe("5");
  });
});
