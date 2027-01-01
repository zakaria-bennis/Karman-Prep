// Migrations 20261230170000_school_fresh_free.sql, 20261231220000_removed_fresh_free.sql and
// 20261231233000_school_new_questions.sql on a real Postgres: a student's new start on Free each time their school's
// time ends, and once when a school or a tutor takes them off. In a throwaway database, dropped afterwards:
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
const NAME = "20261230170000_school_fresh_free";
const REMOVED = "20261231220000_removed_fresh_free";
const EACH = "20261231233000_school_new_questions";
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** Days from now, as SQL. */
const at = (days: number | null) => (days === null ? "null" : `now() + interval '${days} days'`);
/** `by`: who ended it, the student themselves unless said. */
const seat = (o: { school?: number; ends: number; joined: number; left?: number; by?: number }) => {
  const school = id(o.school ?? 1);
  run(`insert into schools (id) values ('${school}') on conflict do nothing;
    insert into school_seats values ('${school}', '${id(9)}', ${at(o.joined)}, ${at(o.left ?? null)},
      ${o.left === undefined ? "null" : `'${id(o.by ?? 9)}'`});
    insert into plan_grants (user_id, source, source_ref, expires_at)
      values ('kid', 'school', '${school}', ${at(o.ends)}) on conflict do nothing;`);
};
const code = (o: { link: number; left: number; by: string }) =>
  run(`insert into tutor_affiliate_redemptions values ('${id(o.link)}', '${id(9)}', ${at(o.left)}, '${o.by}');
    insert into plan_grants (user_id, source, source_ref, revoked_at)
      values ('kid', 'tutor-affiliate', '${id(o.link)}', ${at(o.left)});`);
/** Days since the fresh start, or "" for none. */
const from = () =>
  run("select round(extract(epoch from now() - free_questions_from('kid')) / 86400)");
/** Whether that start is a school's end. */
const ended = () => run("select free_start('kid') ->> 'ended'");
/** The school goes on to a new last day, and that day has come. */
const nextEnd = (days: number) =>
  run(`update plan_grants set expires_at = ${at(days)} where source = 'school'`);

describe.skipIf(!container)("the fresh start on Free", () => {
  beforeAll(() => {
    psql("postgres", `create database ${DATABASE}`);
    run(`create table users (id uuid, clerk_id text);
      create table schools (id uuid primary key, billing_status text default 'free_year');
      create table school_seats (school_id uuid, student_user_id uuid, joined_at timestamptz, removed_at timestamptz,
        removed_by_user_id uuid);
      create table tutor_affiliate_redemptions (id uuid, student_user_id uuid, removed_at timestamptz, removed_by text);
      create table plan_grants (id uuid default gen_random_uuid(), user_id text, source text, source_ref text,
        expires_at timestamptz, revoked_at timestamptz, unique (source, source_ref, user_id));
      insert into users values ('${id(9)}', 'kid');
      ${readFileSync(`supabase/migrations/${NAME}.sql`, "utf8")}
      ${readFileSync(`supabase/migrations/${REMOVED}.sql`, "utf8")}
      ${readFileSync(`supabase/migrations/${EACH}.sql`, "utf8")}`);
  });
  afterAll(() => {
    psql("postgres", `drop database if exists ${DATABASE} with (force)`);
  });
  beforeEach(() => {
    run("truncate schools, school_seats, plan_grants, tutor_affiliate_redemptions");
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
    run("truncate schools, school_seats, plan_grants, tutor_affiliate_redemptions");
    seat({ ends: -5, joined: -100, left: -20 });
    expect(from()).toBe("");
    // and coming back with the class's code changes nothing
    seat({ ends: -5, joined: -1 });
    expect(from()).toBe("");
  });
  it("comes with each end of the school's time, a renewed one and another school's", () => {
    seat({ ends: -50, joined: -100 });
    expect(from()).toBe("50");
    expect(ended()).toBe("true");
    nextEnd(20);
    expect(from()).toBe("50");
    nextEnd(-9);
    expect(from()).toBe("9");
    seat({ school: 2, ends: -1, joined: -40 });
    expect(from()).toBe("1");
    expect(from()).toBe("1");
    expect(run("select count(*) from plan_grants where fresh_free_at is not null")).toBe("1");
  });
  it("is not collected by leaving and joining again, or by being taken off", () => {
    seat({ ends: -50, joined: -100 });
    expect(from()).toBe("50");
    run("update school_seats set removed_at = now(); update plan_grants set revoked_at = now()");
    seat({ ends: -50, joined: 0 });
    expect(from()).toBe("50");
    // a second school takes them off, and a tutor does
    seat({ school: 2, ends: 90, joined: -20, left: -2, by: 7 });
    code({ link: 1, left: -1, by: "tutor" });
    expect(from()).toBe("50");
  });
  it("comes with a school's end also after one from being taken off", () => {
    seat({ ends: 90, joined: -100, left: -30, by: 7 });
    expect(from()).toBe("30");
    expect(ended()).toBe("false");
    seat({ school: 2, ends: -4, joined: -20 });
    expect(from()).toBe("4");
    expect(ended()).toBe("true");
  });
  it("answers the code that was live before with the same moment", () => {
    seat({ ends: -5, joined: -100 });
    expect(
      run("select free_questions_from('kid') = (free_start('kid') ->> 'from')::timestamptz")
    ).toBe("t");
    run("truncate schools, school_seats, plan_grants, tutor_affiliate_redemptions");
    expect(run("select free_questions_from('kid') is null and free_start('kid') is null")).toBe(
      "t"
    );
  });
  it("the third one can be undone and put back, and keeps a start already given", () => {
    seat({ ends: -50, joined: -100 });
    expect(from()).toBe("50");
    run(readFileSync(`supabase/rollbacks/${EACH}.down.sql`, "utf8"));
    nextEnd(-9);
    expect(from()).toBe("50");
    run(`update plan_grants set expires_at = fresh_free_at`);
    run(readFileSync(`supabase/migrations/${EACH}.sql`, "utf8"));
    expect(ended()).toBe("true");
    nextEnd(-9);
    expect(from()).toBe("9");
  });
  it("is the moment a school took them off, while its time still ran", () => {
    seat({ ends: 90, joined: -100, left: -6, by: 7 });
    expect(from()).toBe("6");
  });
  it("is the moment a tutor took them off, and none for one who left the tutor", () => {
    code({ link: 1, left: -4, by: "student" });
    expect(from()).toBe("");
    code({ link: 2, left: -3, by: "tutor" });
    expect(from()).toBe("3");
  });
  it("is given once to one taken off twice", () => {
    seat({ ends: 90, joined: -100, left: -30, by: 7 });
    expect(from()).toBe("30");
    seat({ ends: 90, joined: -20, left: -2, by: 7 });
    code({ link: 1, left: -1, by: "tutor" });
    expect(from()).toBe("30");
    expect(run("select count(*) from plan_grants where fresh_free_at is not null")).toBe("1");
  });
  it("is the last time, when nobody asked in between: work done on Pro never counts", () => {
    seat({ ends: 90, joined: -100, left: -30, by: 7 });
    seat({ ends: 90, joined: -20, left: -2, by: 7 });
    expect(from()).toBe("2");
  });
  it("is none for one who left the class by themselves, or still sits in another class there", () => {
    seat({ ends: 90, joined: -100, left: -6 });
    expect(from()).toBe("");
    seat({ ends: 90, joined: -100, left: -5, by: 7 });
    seat({ ends: 90, joined: -100 });
    expect(from()).toBe("");
  });
  it("is none for one a teacher took out of one class before they left the other by themselves", () => {
    seat({ ends: 90, joined: -100, left: -9, by: 7 });
    seat({ ends: 90, joined: -100, left: -5 });
    expect(from()).toBe("");
  });
  it("the second one can be undone and put back: a school's end still counts, a removal does not", () => {
    run(readFileSync(`supabase/rollbacks/${EACH}.down.sql`, "utf8"));
    run(readFileSync(`supabase/rollbacks/${REMOVED}.down.sql`, "utf8"));
    seat({ ends: 90, joined: -100, left: -6, by: 7 });
    expect(from()).toBe("");
    seat({ school: 2, ends: -5, joined: -100 });
    expect(from()).toBe("5");
    run("truncate schools, school_seats, plan_grants, tutor_affiliate_redemptions");
    run(readFileSync(`supabase/migrations/${REMOVED}.sql`, "utf8"));
    seat({ ends: 90, joined: -100, left: -6, by: 7 });
    expect(from()).toBe("6");
    run(readFileSync(`supabase/migrations/${EACH}.sql`, "utf8"));
  });
  it("can be undone and put back", () => {
    run(readFileSync(`supabase/rollbacks/${EACH}.down.sql`, "utf8"));
    run(readFileSync(`supabase/rollbacks/${NAME}.down.sql`, "utf8"));
    run(readFileSync(`supabase/migrations/${NAME}.sql`, "utf8"));
    seat({ ends: -5, joined: -100 });
    expect(from()).toBe("5");
    run(readFileSync(`supabase/migrations/${REMOVED}.sql`, "utf8"));
    run(readFileSync(`supabase/migrations/${EACH}.sql`, "utf8"));
  });
});
