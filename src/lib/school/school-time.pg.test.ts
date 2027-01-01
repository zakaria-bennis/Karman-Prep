// Migration 20261231230000_school_time.sql on a real Postgres: a school's last day and its students' Pro move
// together, closing and opening a school and a class, and a student who joins, moves or leaves. In a throwaway database:
//   PG_DOCKER_CONTAINER=supabase_db_karman-local npx vitest run school-time.pg
// Invented schools.
import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";

const container = process.env.PG_DOCKER_CONTAINER;
if (!container) noteSkippedPg("school-time.pg.test.ts");
const DATABASE = `school_time_test_${process.pid}`;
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
/** The same beside something else that runs: its answer comes later. */
const beside = (sql: string) =>
  new Promise<string>((done, fail) => {
    const args = ["-U", "postgres", "-d", DATABASE, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
    const p = spawn("docker", ["exec", "-i", container!, "psql", ...args]);
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => (code ? fail(new Error(err)) : done(out.trim())));
    p.stdin.end(sql);
  });
const NAME = "20261231230000_school_time";
const file = (dir: string, end: string) => readFileSync(`supabase/${dir}/${NAME}${end}`, "utf8");
/** A later change of one of its functions. */
const later = (dir: string, end: string) =>
  readFileSync(`supabase/${dir}/20270101040000_reopen_keeps_other_school${end}`, "utf8");
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [SCHOOL, CLASS, OTHER, KID, PAL, TEACHER] = [1, 2, 3, 4, 5, 6].map(id);
/** When a student's Pro ends, in UTC, or "off" once it is taken back. */
const pro = (who: string) =>
  run(`select case when revoked_at is not null then 'off'
    else to_char(expires_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI') end from plan_grants where user_id = '${who}'`);
const seated = (cls: string) =>
  run(`select count(*) from school_seats where class_id = '${cls}' and removed_at is null`);

describe.skipIf(!container)("a school's time", { timeout: 20_000 }, () => {
  beforeAll(() => {
    psql("postgres", `create database ${DATABASE}`);
    const closeClass = readFileSync(
      "supabase/migrations/20261230090000_school_shared_homework.sql",
      "utf8"
    );
    run(`create table users (id uuid primary key, clerk_id text);
      create table schools (id uuid primary key, name text, free_until date, billing_status text default 'free_year',
        updated_at timestamptz default now());
      create table school_classes (id uuid primary key, school_id uuid, archived_at timestamptz);
      create table school_assignments (id uuid);
      create table school_seats (id uuid primary key default gen_random_uuid(), school_id uuid, class_id uuid,
        student_user_id uuid, joined_at timestamptz default now(), removed_at timestamptz, removed_by_user_id uuid);
      create unique index on school_seats (class_id, student_user_id) where removed_at is null;
      create table plan_grants (user_id text, plan_id text, source text, source_ref text, expires_at timestamptz,
        revoked_at timestamptz);
      create unique index on plan_grants (source, source_ref, user_id);
      ${closeClass}
      ${file("migrations", ".sql")}
      ${later("migrations", ".sql")}`);
  });
  afterAll(() => {
    psql("postgres", `drop database if exists ${DATABASE} with (force)`);
  });
  beforeEach(() => {
    run(`truncate users, schools, school_classes, school_seats, plan_grants;
      insert into users values ('${KID}', 'kid'), ('${PAL}', 'pal');
      insert into schools (id, name, free_until) values ('${SCHOOL}', 'Lakeside High', '2099-06-30');
      insert into school_classes values ('${CLASS}', '${SCHOOL}'), ('${OTHER}', '${SCHOOL}');
      insert into school_seats (school_id, class_id, student_user_id)
        values ('${SCHOOL}', '${CLASS}', '${KID}'), ('${SCHOOL}', '${CLASS}', '${PAL}'), ('${SCHOOL}', '${OTHER}', '${PAL}');
      insert into plan_grants select clerk_id, 'practice', 'school', '${SCHOOL}', '2099-07-01 12:00+00' from users;`);
  });

  it("moves its last day and every student's Pro at once, and remembers it was paid", () => {
    run(`select set_school_time('${SCHOOL}', '2100-06-30', true)`);
    expect(pro("kid")).toBe("2100-07-01 12:00");
    expect(run("select free_until || ' ' || (paid_at is not null) from schools")).toBe(
      "2100-06-30 true"
    );
    run(`select set_school_time('${SCHOOL}', '2100-07-30', false)`);
    expect(run("select paid_at is not null from schools")).toBe("t");
    expect(() => run(`select set_school_time('${SCHOOL}', '2020-01-01', true)`)).toThrow("past");
    expect(run(`select set_school_time('${id(99)}', '2100-06-30', true)`)).toBe("f");
  });
  it("closes with its students' Pro, once, and opens again with a new day", () => {
    expect(run(`select close_school('${SCHOOL}')`)).toBe("t");
    expect(run("select count(*) from plan_grants where expires_at <= now()")).toBe("2");
    expect(run(`select close_school('${SCHOOL}')`)).toBe("f");
    run(`select set_school_time('${SCHOOL}', '2100-06-30', false)`);
    expect(run("select closed_at is null from schools")).toBe("t");
    expect(pro("kid")).toBe("2100-07-01 12:00");
  });
  it("opens a closed class with the students it closed with, not one who left before", () => {
    run(
      `update school_seats set removed_at = now() - interval '9 days' where student_user_id = '${PAL}' and class_id = '${CLASS}'`
    );
    run(`select close_school_class('${SCHOOL}', '${CLASS}', '${TEACHER}')`);
    expect([seated(CLASS), pro("kid")]).toEqual(["0", "off"]);
    expect(run(`select reopen_school_class('${SCHOOL}', '${CLASS}')`)).toBe("1");
    expect([seated(CLASS), pro("kid")]).toEqual(["1", "2099-07-01 12:00"]);
    // open already, or another school's
    expect(run(`select reopen_school_class('${SCHOOL}', '${CLASS}')`)).toBe("");
    expect(run(`select reopen_school_class('${id(98)}', '${CLASS}')`)).toBe("");
  });
  const seatOf = (who: string, cls: string) =>
    run(
      `select id from school_seats where student_user_id = '${who}' and class_id = '${cls}' and removed_at is null`
    );
  const leave = (who: string, cls: string) =>
    run(`select leave_school_class('${SCHOOL}', '${seatOf(who, cls)}', '${TEACHER}')`);
  const closeClass = (cls: string) =>
    run(`select close_school_class('${SCHOOL}', '${cls}', '${TEACHER}')`);
  const reopen = (cls: string) => run(`select reopen_school_class('${SCHOOL}', '${cls}')`);
  const join = (who: string, cls: string) =>
    run(`select join_school_class('${cls}', '${who}', 'practice')`);

  it("does not bring back one a teacher took off the school since", () => {
    closeClass(CLASS);
    expect(pro("pal")).toBe("2099-07-01 12:00");
    expect(leave(PAL, OTHER)).toBe("t");
    expect(pro("pal")).toBe("off");
    // KID alone
    expect(reopen(CLASS)).toBe("1");
    expect([seatOf(PAL, CLASS), pro("pal"), pro("kid")]).toEqual(["", "off", "2099-07-01 12:00"]);
  });
  it("brings back one whose other class only closed, or who has joined the school again", () => {
    closeClass(CLASS);
    closeClass(OTHER);
    expect(pro("pal")).toBe("off");
    expect(reopen(CLASS)).toBe("2");
    expect(pro("pal")).toBe("2099-07-01 12:00");
    reopen(OTHER);
    closeClass(CLASS);
    leave(PAL, OTHER);
    expect(join(PAL, OTHER)).toBe("seated");
    expect(reopen(CLASS)).toBe("2");
  });
  it("leaves one who has joined another school since where they are", () => {
    const [THEIRS, THERE] = [id(20), id(21)];
    run(`insert into schools (id, name, free_until) values ('${THEIRS}', 'Hillcrest High', '2099-06-30');
      insert into school_classes values ('${THERE}', '${THEIRS}')`);
    // PAL has sat in both schools all along
    run(`insert into school_seats (school_id, class_id, student_user_id, joined_at)
      values ('${THEIRS}', '${THERE}', '${PAL}', now() - interval '9 days')`);
    closeClass(CLASS);
    closeClass(OTHER);
    expect(join(KID, THERE)).toBe("seated");
    const ofSchool = `select revoked_at is not null from plan_grants where user_id = 'kid' and source_ref = '${SCHOOL}'`;
    expect(reopen(CLASS)).toBe("1");
    expect([seatOf(KID, CLASS) !== "", seatOf(PAL, CLASS) !== ""]).toEqual([false, true]);
    expect([seatOf(KID, THERE) !== "", run(ofSchool)]).toEqual([true, "t"]);
    // gone from there again: this class is theirs to come back to
    closeClass(CLASS);
    run(
      `update school_seats set removed_at = now() where class_id = '${THERE}' and student_user_id = '${KID}'`
    );
    run(`update school_seats set removed_at = (select archived_at from school_classes where id = '${CLASS}')
      where class_id = '${CLASS}' and student_user_id = '${KID}'`);
    expect(reopen(CLASS)).toBe("2");
  });
  it("takes a student off with the Pro of their last class, both or neither", () => {
    expect(leave(PAL, CLASS)).toBe("t");
    expect(pro("pal")).toBe("2099-07-01 12:00");
    const seat = seatOf(PAL, OTHER);
    run("alter table plan_grants add constraint broken check (revoked_at is null)");
    expect(() => leave(PAL, OTHER)).toThrow("broken");
    expect(seatOf(PAL, OTHER)).toBe(seat);
    run("alter table plan_grants drop constraint broken");
    leave(PAL, OTHER);
    expect(pro("pal")).toBe("off");
    // gone already
    expect(run(`select leave_school_class('${SCHOOL}', '${seat}', '${TEACHER}')`)).toBe("f");
  });
  it("a new last day is only for students who hold a seat", () => {
    run(`update school_seats set removed_at = now() where student_user_id = '${KID}'`);
    run(`select set_school_time('${SCHOOL}', '2100-06-30', true)`);
    expect([pro("kid"), pro("pal")]).toEqual(["2099-07-01 12:00", "2100-07-01 12:00"]);
  });
  it("seats a student with Pro until the school's day, and no one in what is closed or over", () => {
    leave(KID, CLASS);
    expect([join(KID, CLASS), pro("kid")]).toEqual(["seated", "2099-07-01 12:00"]);
    expect([join(KID, CLASS), seated(CLASS)]).toEqual(["seated", "2"]);
    leave(KID, CLASS);
    closeClass(CLASS);
    expect(join(KID, CLASS)).toBe("closed");
    expect(join(KID, id(97))).toBe("closed");
    run(`update schools set free_until = '2020-06-30'`);
    expect(join(KID, OTHER)).toBe("over");
    run(`update schools set free_until = '2099-06-30', closed_at = now()`);
    expect([join(KID, OTHER), seatOf(KID, OTHER), pro("kid")]).toEqual(["over", "", "off"]);
  });
  it("a join that meets the school closing waits for it, and leaves no Pro on", async () => {
    leave(KID, CLASS);
    const closing = beside(
      `begin; select close_school('${SCHOOL}'); select pg_sleep(1.5); commit;`
    );
    await new Promise((r) => setTimeout(r, 700));
    expect(join(KID, CLASS)).toBe("over");
    await closing;
    expect(
      run("select count(*) from plan_grants where revoked_at is null and expires_at > now()")
    ).toBe("0");
  });
  it("a class that meets a join into another one waits for it, and the student keeps Pro", async () => {
    const joining = beside(
      `begin; select join_school_class('${OTHER}', '${KID}', 'practice'); select pg_sleep(1.5); commit;`
    );
    await new Promise((r) => setTimeout(r, 700));
    closeClass(CLASS);
    await joining;
    expect([seatOf(KID, OTHER) !== "", pro("kid")]).toEqual([true, "2099-07-01 12:00"]);
  });

  it("moves a student, who keeps Pro, and never into a closed class", () => {
    const seat = (who: string) =>
      run(
        `select id from school_seats where student_user_id = '${who}' and class_id = '${CLASS}' and removed_at is null`
      );
    const move = (who: string, to: string) =>
      run(`select move_school_student('${SCHOOL}', '${seat(who)}', '${to}', '${TEACHER}')`);
    expect(move(KID, OTHER)).toBe("t");
    expect([seated(CLASS), seated(OTHER), pro("kid")]).toEqual(["1", "2", "2099-07-01 12:00"]);
    // one who sits there already keeps one seat
    expect(move(PAL, OTHER)).toBe("t");
    expect([seated(CLASS), seated(OTHER)]).toEqual(["0", "2"]);
    run(`update school_classes set archived_at = now() where id = '${CLASS}'`);
    const at = run(
      `select id from school_seats where student_user_id = '${KID}' and removed_at is null`
    );
    expect(run(`select move_school_student('${SCHOOL}', '${at}', '${CLASS}', '${TEACHER}')`)).toBe(
      "f"
    );
    expect(seated(OTHER)).toBe("2");
  });
  it("is for the server alone, and can be undone and put back", () => {
    for (const f of [
      "set_school_time(uuid,date,boolean)",
      "close_school(uuid)",
      "close_school_class(uuid,uuid,uuid)",
      "join_school_class(uuid,uuid,text)",
      "leave_school_class(uuid,uuid,uuid)",
    ])
      expect(run(`select has_function_privilege('anon', '${f}', 'execute')`)).toBe("f");
    run(later("rollbacks", ".down.sql"));
    run(file("rollbacks", ".down.sql"));
    // the class close that was there before is back
    expect(run(`select close_school_class('${SCHOOL}', '${CLASS}', '${TEACHER}')`)).toBe("2");
    run(file("migrations", ".sql"));
    run(later("migrations", ".sql"));
    expect(run(`select close_school('${SCHOOL}')`)).toBe("t");
  });
});
