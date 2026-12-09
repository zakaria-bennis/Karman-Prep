// Migration 20261208230000_guarantee_starts.sql on a real Postgres: the guarantee's start is saved once,
// one per student, at the first official event, and only the admin's void or set changes it (founder,
// 2026-12-08: a number a parent has seen never moves; a sent report counts right away). The reviewer's
// scenarios on PR 472, one by one, in a throwaway database that is dropped afterwards. Either:
//   PG_DOCKER_CONTAINER=supabase_db_karman-local npx vitest run guarantee-starts.pg   (no psql needed)
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run guarantee-starts.pg
// Invented people and ids.
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { GUARANTEE } from "@/lib/marketing/offer";
import { noteSkippedPg } from "@/test/pg/skipped-note";

const container = process.env.PG_DOCKER_CONTAINER;
const target = process.env.CATALOG_POOL_PG ?? (container ? "-U postgres" : undefined);
if (!container) noteSkippedPg("guarantee-starts.pg.test.ts");
const ROOT = path.resolve(__dirname, "../../..");
const MIGRATION = "20261208230000_guarantee_starts.sql";
const DATABASE = `guarantee_starts_test_${process.pid}`;
const work = target ? mkdtempSync(path.join(tmpdir(), "guarantee-starts-")) : "";
let files = 0;

/** psql on the host, or inside the local Supabase container; the SQL goes in on stdin. */
function command(database: string): [string, string[]] {
  const args = [
    ...target!.split(/\s+/).filter(Boolean),
    ...["-d", database, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"],
  ];
  return container ? ["docker", ["exec", "-i", container, "psql", ...args]] : ["psql", args];
}

function psql(database: string, sql: string) {
  const [cmd, args] = command(database);
  const run = spawnSync(cmd, args, { input: sql, encoding: "utf8" });
  if (run.status !== 0) throw new Error(run.stderr || `psql failed (${run.status})`);
  return run.stdout.trim();
}
const run = (sql: string) => psql(DATABASE, sql);

/** A second connection, running at the same time as others. */
function runAsync(sql: string): Promise<string> {
  const file = path.join(work, `async-${files++}.sql`);
  writeFileSync(file, sql);
  const [cmd, args] = command(DATABASE);
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => (code === 0 ? resolve(out.trim()) : reject(new Error(err))));
    p.stdin.end(readFileSync(file, "utf8"));
  });
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// only the columns the migration reads or writes, as the real tables have them
const SCHEMA = `
create schema if not exists auth;
create or replace function auth.role() returns text language sql as $$ select 'service_role' $$;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
create table public.seat_reservations (id uuid primary key, clerk_user_id text, status text);
create table public.exam_sittings (
  id uuid primary key default gen_random_uuid(), student_id text not null, form smallint not null,
  completed_at timestamptz, result jsonb, coins int);
create table public.score_reports (
  id uuid primary key default gen_random_uuid(), student_clerk_id text, reservation_id uuid,
  kind text not null, created_at timestamptz not null default now(),
  read_total int, read_reading_writing int, read_math int, read_test_date date, read_name text,
  verdict text, flags jsonb, model_note text, model text, checked_at timestamptz,
  student_total int, corrected_at timestamptz, review_verdict text, reviewed_by text,
  reviewed_at timestamptz);
create table public.users (id uuid primary key default gen_random_uuid(), clerk_id text);
create table public.plan_grants (user_id text, plan_id text, revoked_at timestamptz);
`;
const migration = () => readFileSync(path.join(ROOT, "supabase/migrations", MIGRATION), "utf8");

const KID = "user_invented_kid";
const SEAT = "00000000-0000-4000-8000-0000000000c1";
/** The student's live starts, as score, source and the day set, earliest first. */
const live = (kid = KID) =>
  run(
    `select string_agg(score || ' ' || source || ' ' || to_char(set_at at time zone 'UTC', 'YYYY-MM-DD'),
                       ' | ' order by set_at)
       from guarantee_starts_of('${kid}', null) where voided_at is null`
  );
const events = () => Number(run(`select count(*) from guarantee_start_events`));
const startId = (kid = KID) =>
  run(`select id from guarantee_starts_of('${kid}', null) where voided_at is null limit 1`);
/** The admin's verdict, on the total the admin's screen showed: the report's own, unless given. */
const review = (id: string, verdict: "real" | "fake", shown?: number | null) =>
  JSON.parse(
    run(
      `select review_report('${id}', '${verdict}', 'admin_invented', ${
        shown === undefined
          ? `(select case when corrected_at is not null then student_total else read_total end
                from score_reports where id = '${id}')`
          : (shown ?? "null")
      })`
    )
  ) as Record<string, unknown>;
/** The admin's Set start, on the score the admin's screen showed. */
const adminSet = (
  who: { kid?: string; seat?: string },
  source: string,
  id: string,
  shown: number,
  reason: string
) =>
  run(
    `select admin_set_guarantee_start(${who.kid ? `'${who.kid}'` : "null"}, ${
      who.seat ? `'${who.seat}'` : "null"
    }, '${source}', '${id}', ${shown}, '${reason.replace(/'/g, "''")}', 'admin_invented')`
  );
const onPlan = (kid = KID) => run(`insert into plan_grants values ('${kid}', 'cohort', null)`);
const needs = () =>
  run(
    `select string_agg(coalesce(student_clerk_id, reservation_id::text) || ':' || why, ',' order by why)
       from guarantee_needs_start()`
  );

/** A report sent at `at` (a day means 15:00 UTC), then its check saved: event 2. */
function sendReport(
  at: string,
  total: number | null,
  testDate: string | null,
  who: { kid?: string; seat?: string } = { kid: KID }
) {
  const when = at.length === 10 ? `${at}T15:00:00Z` : at;
  const id = run(
    `insert into score_reports (student_clerk_id, reservation_id, kind, created_at)
     values (${who.kid ? `'${who.kid}'` : "null"}, ${who.seat ? `'${who.seat}'` : "null"}, 'before',
             '${when}') returning id`
  );
  run(
    `select 1 from save_report_check('${id}', ${total ?? "null"}, null, null,
       ${testDate ? `'${testDate}'` : "null"}, null, 'looks-real', '[]', null, null)`
  );
  return id;
}

/** A placement exam finished on `day`: event 1. */
function finishPlacement(day: string, result: object, kid = KID) {
  const id = run(`insert into exam_sittings (student_id, form) values ('${kid}', 99) returning id`);
  run(`select complete_exam_sitting('${id}', '${JSON.stringify(result)}', 10, '${day}T15:00:00Z')`);
  return id;
}

/** Makes every start save fail until the migration is run again. */
const breakStartSaves = () =>
  run(`create or replace function set_guarantee_start(
         p_clerk text, p_seat uuid, p_score int, p_source text, p_source_id uuid, p_at timestamptz,
         p_actor text, p_reason text default null, p_admin boolean default false)
       returns uuid language plpgsql as $$ begin raise exception 'broken on purpose'; end $$`);

/** The day `months` before `day` on the calendar, the last day of a shorter month standing in (as
 *  Postgres counts; JavaScript alone would roll Apr 31 over to May 1). */
function monthsBefore(day: string, months: number) {
  const [y, m, d] = day.split("-").map(Number);
  const first = new Date(Date.UTC(y!, m! - 1 - months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d!, last));
  return first.toISOString().slice(0, 10);
}
const dayBefore = (day: string) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

describe.skipIf(!target)("the guarantee start is saved once, one per student", () => {
  beforeAll(() => {
    psql("postgres", `create database ${DATABASE}`);
    run(SCHEMA);
    run(migration());
  });
  afterAll(() => {
    psql("postgres", `drop database if exists ${DATABASE} with (force)`);
  });
  beforeEach(() => {
    run(
      `truncate guarantee_start_events, guarantee_starts, score_reports, exam_sittings, seat_reservations, users, plan_grants, guarantee_sweep_failures cascade`
    );
  });

  it("keeps the SQL months equal to the written term", () => {
    expect(Number(run(`select guarantee_baseline_months()`))).toBe(GUARANTEE.baselineMonths);
  });

  it("H1: day 1 report at 1200, day 3 placement at 1150, day 5 admin says real: stays 1200", () => {
    const report = sendReport("2026-11-01", 1200, "2026-10-04");
    expect(live()).toBe("1200 report 2026-11-01");
    finishPlacement("2026-11-03", { total: 1150 });
    expect(live()).toBe("1200 report 2026-11-01");
    expect(review(report, "real")).toMatchObject({ ok: true, start: "already", is_start: true });
    expect(live()).toBe("1200 report 2026-11-01");
  });

  it("repeated real clicks change nothing and log nothing", () => {
    const report = sendReport("2026-11-01", 1200, "2026-10-04");
    const before = events();
    for (let i = 0; i < 3; i++) review(report, "real");
    expect(live()).toBe("1200 report 2026-11-01");
    expect(events()).toBe(before);
  });

  it("a correction after the report counted leaves the saved start alone", () => {
    const report = sendReport("2026-11-01", 1200, "2026-10-04");
    run(
      `update score_reports set student_total = 1000, corrected_at = now(),
         flags = '[{"code":"corrected"}]', verdict = 'needs-look' where id = '${report}'`
    );
    review(report, "real");
    expect(live()).toBe("1200 report 2026-11-01");
  });

  it("a second, lower report never replaces the first", () => {
    sendReport("2026-11-01", 1200, "2026-10-04");
    sendReport("2026-11-02", 1010, "2026-10-04");
    expect(live()).toBe("1200 report 2026-11-01");
  });

  it("fake keeps the start; the void removes it; after it only an admin sets the next one", () => {
    onPlan();
    const report = sendReport("2026-11-01", 1200, "2026-10-04");
    expect(review(report, "fake")).toEqual({ ok: true, is_start: true });
    expect(live()).toBe("1200 report 2026-11-01");
    const start = startId();
    expect(() =>
      run(`select void_guarantee_start('${start}', 'short', 'a', null, null, null)`)
    ).toThrow(/reason/);
    run(
      `select void_guarantee_start('${start}', 'The report was edited, ruled fake.', 'admin_invented', null, null, null)`
    );
    expect(live()).toBe("");
    expect(
      run(`select action || ' ' || reason from guarantee_start_events where action = 'void'`)
    ).toBe("void The report was edited, ruled fake.");
    // no event and no sweep saves one by itself; the admin's list shows the student
    const placement = finishPlacement("2026-11-10", { total: 1130 });
    sendReport("2026-11-11", 1150, "2026-10-04");
    expect(Number(run(`select guarantee_sweep()`))).toBe(0);
    expect(live()).toBe("");
    expect(needs()).toBe(`${KID}:voided`);
    // the admin sets it, with a reason
    expect(() => adminSet({ kid: KID }, "placement", placement, 1130, "x")).toThrow(/reason/);
    adminSet({ kid: KID }, "placement", placement, 1130, "Placement exam taken after the void.");
    expect(live()).toMatch(/^1130 placement /);
    expect(needs()).toBe("");
    expect(() =>
      adminSet({ kid: KID }, "placement", placement, 1130, "A second one while one is live.")
    ).toThrow(/already live/);
  });

  it("the admin's set refuses another student's exam, and takes a report under the student's seat", () => {
    run(`insert into seat_reservations values ('${SEAT}', '${KID}', 'placed')`);
    const theirs = finishPlacement("2026-11-03", { total: 1400 }, "user_invented_other");
    const seatReport = run(
      `insert into score_reports (reservation_id, kind, created_at, read_total)
       values ('${SEAT}', 'before', '2026-11-01T15:00:00Z', 1240) returning id`
    );
    expect(() =>
      adminSet({ kid: KID }, "placement", theirs, 1400, "Not this student at all.")
    ).toThrow(/not this student/);
    adminSet({ kid: KID }, "report", seatReport, 1240, "The seat report was checked.");
    expect(live()).toMatch(/^1240 report /);
  });

  it("void and replace takes the same student's finished placement exam, and only theirs", () => {
    sendReport("2026-11-01", 1200, "2026-10-04");
    const mine = finishPlacement("2026-11-03", { total: 1150 });
    const theirs = finishPlacement("2026-11-03", { total: 1400 }, "user_invented_other");
    const start = startId();
    expect(() =>
      run(
        `select void_guarantee_start('${start}', 'Wrong student on report.', 'a', 'placement', '${theirs}', 1400)`
      )
    ).toThrow(/replacement/);
    // the failed call voided nothing
    expect(live()).toBe("1200 report 2026-11-01");
    run(
      `select void_guarantee_start('${start}', 'Wrong student on report.', 'a', 'placement', '${mine}', 1150)`
    );
    expect(live()).toBe("1150 placement 2026-11-03");
  });

  it("void and replace takes another of the student's reports, one filed under their seat included", () => {
    run(`insert into seat_reservations values ('${SEAT}', '${KID}', 'paid')`);
    sendReport("2026-11-01", 1200, "2026-10-04");
    const seatReport = run(
      `insert into score_reports (reservation_id, kind, created_at, read_total)
       values ('${SEAT}', 'before', '2026-11-02T15:00:00Z', 1180) returning id`
    );
    run(
      `select void_guarantee_start('${startId()}', 'The first report was the wrong student.', 'a',
         'report', '${seatReport}', 1180)`
    );
    expect(live()).toBe("1180 report 2026-11-02");
    expect(
      run(`select string_agg(action, ',' order by at, action desc) from guarantee_start_events`)
    ).toBe("set,void,replace");
  });

  it("ties: two events at the same moment save one start", () => {
    sendReport("2026-11-01", 1200, "2026-10-04");
    finishPlacement("2026-11-01", { total: 1150 });
    expect(Number(run(`select count(*) from guarantee_starts where voided_at is null`))).toBe(1);
    expect(live()).toBe("1200 report 2026-11-01");
  });

  it("a placement exam with no total saves nothing", () => {
    finishPlacement("2026-11-01", { total: null });
    expect(live()).toBe("");
  });

  it("real on a report with no total says so and saves nothing; once corrected, real saves it", () => {
    const report = sendReport("2026-11-01", null, null);
    expect(live()).toBe("");
    expect(review(report, "real", null)).toEqual({ ok: true, start: "none", why: "no_total" });
    run(
      `update score_reports set student_total = 1180, corrected_at = now() where id = '${report}'`
    );
    expect(live()).toBe("");
    expect(review(report, "real")).toEqual({ ok: true, start: "set", score: 1180 });
    expect(live()).toMatch(/^1180 report /);
  });

  it("a failed real saves neither the verdict nor a start", () => {
    const report = sendReport("2026-11-01", 1200, "2025-01-04"); // too old: waits for an admin
    breakStartSaves();
    try {
      expect(() => review(report, "real")).toThrow(/broken on purpose/);
      expect(run(`select coalesce(review_verdict, 'none') from score_reports`)).toBe("none");
      expect(live()).toBe("");
    } finally {
      run(migration());
    }
  });

  it("an SAT older than the written months waits for an admin; one just inside counts", () => {
    const inside = monthsBefore("2026-11-01", GUARANTEE.baselineMonths);
    sendReport("2026-11-01", 1200, dayBefore(inside));
    expect(live()).toBe("");
    sendReport("2026-11-01", 1210, inside);
    expect(live()).toBe("1210 report 2026-11-01");
  });

  it("counts months back from the last day of a long month as the calendar does", () => {
    // Aug 31 less six months is Feb 28, 2026
    const sent = "2026-08-31";
    const inside = GUARANTEE.baselineMonths === 6 ? "2026-02-28" : null;
    if (!inside) return;
    sendReport(sent, 1200, "2026-02-27");
    expect(live()).toBe("");
    sendReport(sent, 1210, inside);
    expect(live()).toBe("1210 report 2026-08-31");
  });

  it("counts from the Central day of an evening US send, not the UTC day", () => {
    // 03:00 UTC on Nov 1 is 10 pm on Oct 31 in Chicago: the window starts Apr 30, not May 1
    const at = "2026-11-01T03:00:00Z";
    const inside = monthsBefore("2026-10-31", GUARANTEE.baselineMonths);
    sendReport(at, 1200, dayBefore(inside));
    expect(live()).toBe("");
    sendReport(at, 1210, inside);
    expect(live()).toMatch(/^1210 report /);
  });

  it("an SAT dated after the day the report was sent waits for an admin", () => {
    sendReport("2026-11-01", 1200, "2026-11-02");
    expect(live()).toBe("");
    sendReport("2026-11-01", 1210, "2026-11-01");
    expect(live()).toMatch(/^1210 report /);
  });

  it("a report with no readable test date waits for an admin", () => {
    const report = sendReport("2026-11-01", 1200, null);
    expect(live()).toBe("");
    expect(review(report, "real")).toMatchObject({ start: "set", score: 1200 });
  });

  it("Free placement, then a report through an unlinked seat, then the seat is linked: one start", () => {
    finishPlacement("2026-11-01", { total: 1100 });
    run(`insert into seat_reservations values ('${SEAT}', null, 'paid')`);
    sendReport("2026-11-05", 1240, "2026-10-04", { seat: SEAT });
    // two people as far as the database knows, until the seat is linked
    expect(Number(run(`select count(*) from guarantee_starts where voided_at is null`))).toBe(2);
    run(
      `update seat_reservations set clerk_user_id = '${KID}', status = 'placed' where id = '${SEAT}'`
    );
    expect(live()).toBe("1100 placement 2026-11-01");
    expect(
      run(`select actor || ': ' || reason from guarantee_start_events where action = 'void'`)
    ).toBe("system: The seat was linked to the student's account. The earlier start stays.");
    // a void of the one shown never makes another appear
    run(
      `select void_guarantee_start('${startId()}', 'Checking the placement exam.', 'a', null, null, null)`
    );
    expect(live()).toBe("");
  });

  it("a seat that leaves paid still keeps the student to one start", () => {
    run(`insert into seat_reservations values ('${SEAT}', '${KID}', 'paid')`);
    sendReport("2026-11-01", 1240, "2026-10-04", { seat: SEAT });
    run(`update seat_reservations set status = 'refunded' where id = '${SEAT}'`);
    finishPlacement("2026-11-03", { total: 1150 });
    expect(live()).toBe("1240 report 2026-11-01");
  });

  it("finishing the same sitting twice saves once", () => {
    const id = finishPlacement("2026-11-01", { total: 1150 });
    expect(
      run(`select complete_exam_sitting('${id}', '{"total":1300}', 10, '2026-11-02T15:00:00Z')`)
    ).toBe("f");
    expect(live()).toBe("1150 placement 2026-11-01");
  });

  it("a failed start save never loses the exam result or the report check; the sweep saves it", () => {
    breakStartSaves();
    let sitting = "";
    let report = "";
    try {
      sitting = finishPlacement("2026-11-01", { total: 1150 });
      report = sendReport("2026-11-02", 1200, "2026-10-04", { kid: "user_invented_two" });
      expect(run(`select result ->> 'total' from exam_sittings where id = '${sitting}'`)).toBe(
        "1150"
      );
      expect(run(`select read_total from score_reports where id = '${report}'`)).toBe("1200");
      expect(live()).toBe("");
    } finally {
      run(migration()); // restores the function; the migration's own sweep runs here too
    }
    expect(live()).toBe("1150 placement 2026-11-01");
    expect(live("user_invented_two")).toBe("1200 report 2026-11-02");
  });

  it("the sweep saves the starts events missed, earliest first, a placement exam first at a tie", () => {
    run(
      `insert into exam_sittings (student_id, form, completed_at, result)
         values ('${KID}', 99, '2026-11-01T15:00:00Z', '{"total":1150}');
       insert into score_reports (student_clerk_id, kind, created_at, read_total, read_test_date)
         values ('${KID}', 'before', '2026-11-01T15:00:00Z', 1200, '2026-10-04'),
                ('user_invented_two', 'before', '2026-11-02T15:00:00Z', 1300, '2026-10-04')`
    );
    expect(Number(run(`select guarantee_sweep()`))).toBe(2);
    expect(live()).toBe("1150 placement 2026-11-01");
    const n = events();
    expect(Number(run(`select guarantee_sweep()`))).toBe(0);
    expect(events()).toBe(n);
  });

  it("two connections saving for one student at the same moment save one start", async () => {
    run(`insert into seat_reservations values ('${SEAT}', '${KID}', 'paid')`);
    const hold = (call: string) => `begin; select ${call}; select pg_sleep(0.6); commit;`;
    await Promise.all([
      runAsync(
        hold(
          `set_guarantee_start('${KID}', null, 1150, 'placement', gen_random_uuid(), now(), 'one')`
        )
      ),
      runAsync(
        hold(
          `set_guarantee_start(null, '${SEAT}', 1240, 'report', gen_random_uuid(), now(), 'two')`
        )
      ),
    ]);
    expect(Number(run(`select count(*) from guarantee_starts where voided_at is null`))).toBe(1);
    expect(events()).toBe(1);
  });

  it("a save racing a void waits for it, and then saves nothing", async () => {
    sendReport("2026-11-01", 1200, "2026-10-04");
    const start = startId();
    const report = run(
      `insert into score_reports (student_clerk_id, kind, created_at)
       values ('${KID}', 'before', '2026-11-02T15:00:00Z') returning id`
    );
    const voiding = runAsync(
      `begin; select void_guarantee_start('${start}', 'Voided while a report arrives.', 'a', null, null, null);
       select pg_sleep(0.8); commit;`
    );
    await wait(250);
    const saving = runAsync(
      `select 1 from save_report_check('${report}', 1300, null, null, '2026-10-04', null,
         'looks-real', '[]', null, null)`
    );
    await Promise.all([voiding, saving]);
    expect(live()).toBe("");
    expect(run(`select read_total from score_reports where id = '${report}'`)).toBe("1300");
  });

  it("no one but the service role may call any of the functions", () => {
    const grants = run(
      `select string_agg(distinct routine_name || ':' || grantee, ',')
         from information_schema.routine_privileges
        where routine_name like any (array['guarantee_%', 'set_guarantee_start', 'save_report_check',
                'complete_exam_sitting', 'review_report', 'admin_set_guarantee_start',
                'void_guarantee_start', 'report_starts_on_send'])
          and grantee in ('anon', 'authenticated', 'PUBLIC')`
    );
    expect(grants).toBe("");
  });

  it("High 1: a number the student types after an admin's real is never saved by the sweep", () => {
    onPlan();
    const report = sendReport("2026-11-01", null, null);
    expect(review(report, "real", null)).toEqual({ ok: true, start: "none", why: "no_total" });
    run(
      `update score_reports set student_total = 1450, corrected_at = now() where id = '${report}'`
    );
    expect(Number(run(`select guarantee_sweep()`))).toBe(0);
    expect(live()).toBe("");
    // the admin is told, lastingly, that a start is needed
    expect(needs()).toBe(`${KID}:real`);
    // the admin acts on that exact number, or is told it changed
    expect(() =>
      adminSet({ kid: KID }, "report", report, 1400, "Checked against the College Board.")
    ).toThrow(/numbers changed/);
    adminSet({ kid: KID }, "report", report, 1450, "Checked against the College Board.");
    expect(live()).toMatch(/^1450 report /);
    expect(needs()).toBe("");
  });

  it("real on numbers that changed under the admin saves nothing and says so", () => {
    const report = sendReport("2026-11-01", 1200, "2025-01-04"); // too old: waits for an admin
    run(
      `update score_reports set student_total = 1000, corrected_at = now() where id = '${report}'`
    );
    expect(review(report, "real", 1200)).toEqual({ ok: false, why: "changed" });
    expect(run(`select coalesce(review_verdict, 'none') from score_reports`)).toBe("none");
    expect(live()).toBe("");
    expect(review(report, "real", 1000)).toEqual({ ok: true, start: "set", score: 1000 });
  });

  it("Set start works for a student who exists only as a seat", () => {
    run(`insert into seat_reservations values ('${SEAT}', null, 'paid')`);
    const seatReport = sendReport("2026-11-01", 1240, "2026-10-04", { seat: SEAT });
    const start = run(`select id from guarantee_starts where reservation_id = '${SEAT}'`);
    run(
      `select void_guarantee_start('${start}', 'The report was the wrong student.', 'a', null, null, null)`
    );
    expect(needs()).toBe(`${SEAT}:voided`);
    adminSet({ seat: SEAT }, "report", seatReport, 1240, "Checked again with the parent.");
    expect(
      run(
        `select score from guarantee_starts where reservation_id = '${SEAT}' and voided_at is null`
      )
    ).toBe("1240");
  });

  it("one bad row never stops the sweep, and runs stay bounded", () => {
    run(
      `insert into exam_sittings (student_id, form, completed_at, result) values
         ('user_invented_bad', 99, '2026-11-01T15:00:00Z', '{"total":1330}'),
         ('user_invented_two', 99, '2026-11-02T15:00:00Z', '{"total":1200}'),
         ('user_invented_three', 99, '2026-11-03T15:00:00Z', '{"total":1210}');
       create function refuse_1330() returns trigger language plpgsql as $$
         begin if new.score = 1330 then raise exception 'a bad row'; end if; return new; end $$;
       create trigger refuse_1330 before insert on guarantee_starts
         for each row execute function refuse_1330();`
    );
    try {
      expect(Number(run(`select guarantee_sweep(2)`))).toBe(1);
      expect(live("user_invented_two")).toMatch(/^1200 /);
      expect(live("user_invented_three")).toBe("");
      expect(Number(run(`select guarantee_sweep(2)`))).toBe(1);
      expect(live("user_invented_three")).toMatch(/^1210 /);
    } finally {
      run(`drop trigger refuse_1330 on guarantee_starts; drop function refuse_1330()`);
    }
  });

  it("a start still missing after 15 minutes is listed for the admin, only on a guaranteed plan", () => {
    breakStartSaves();
    try {
      finishPlacement("2026-11-01", { total: 1150 });
      finishPlacement("2026-11-01", { total: 1150 }, "user_invented_free");
    } finally {
      // restore the functions without the migration's own sweep run
      run(migration().replace(/do \$sweep\$[\s\S]*?\$sweep\$;/, ""));
    }
    expect(needs()).toBe("");
    onPlan();
    expect(needs()).toBe(`${KID}:missing`);
    run(`select guarantee_sweep()`);
    expect(needs()).toBe("");
  });

  it("void and replace saves nothing when the report's numbers changed under the admin", () => {
    onPlan();
    finishPlacement("2026-11-01", { total: 1100 });
    const report = run(
      `insert into score_reports (student_clerk_id, kind, created_at, read_total)
       values ('${KID}', 'before', '2026-11-02T15:00:00Z', 1200) returning id`
    );
    // the panel offered "Score report 1200"; the student corrects it to 1450
    run(
      `update score_reports set student_total = 1450, corrected_at = now() where id = '${report}'`
    );
    const start = startId();
    expect(() =>
      run(
        `select void_guarantee_start('${start}', 'The placement exam was a mistake.', 'a',
           'report', '${report}', 1200)`
      )
    ).toThrow(/numbers changed/);
    // nothing changed, the void included
    expect(live()).toMatch(/^1100 placement /);
    run(
      `select void_guarantee_start('${start}', 'The placement exam was a mistake.', 'a',
         'report', '${report}', 1450)`
    );
    expect(live()).toMatch(/^1450 report /);
  });

  it("real on an empty shown total is refused once the student typed a number", () => {
    const report = sendReport("2026-11-01", null, null);
    run(
      `update score_reports set student_total = 1450, corrected_at = now() where id = '${report}'`
    );
    expect(review(report, "real", null)).toEqual({ ok: false, why: "changed" });
    expect(live()).toBe("");
  });

  it("a placement total that is not a whole score from 400 to 1600 is shown to the admin, never retried", () => {
    onPlan();
    run(
      `insert into exam_sittings (student_id, form, completed_at, result)
       values ('${KID}', 99, '2026-11-01T15:00:00Z', '{"total":1205.5}'),
              ('user_invented_big', 99, '2026-11-01T15:00:00Z', '{"total":99999999999}')`
    );
    expect(Number(run(`select guarantee_sweep()`))).toBe(0);
    expect(run(`select count(*) from guarantee_missing()`)).toBe("0");
    expect(needs()).toBe(`${KID}:bad_total`);
  });

  it("a row whose save fails waits 24 hours, so it never holds the sweep's window", () => {
    run(
      `insert into exam_sittings (student_id, form, completed_at, result) values
         ('user_invented_bad', 99, '2026-11-01T15:00:00Z', '{"total":1330}'),
         ('user_invented_two', 99, '2026-11-02T15:00:00Z', '{"total":1200}');
       create function refuse_1330() returns trigger language plpgsql as $$
         begin if new.score = 1330 then raise exception 'a bad row'; end if; return new; end $$;
       create trigger refuse_1330 before insert on guarantee_starts
         for each row execute function refuse_1330();`
    );
    try {
      // a window of one: the bad row comes first, fails, and is recorded
      expect(Number(run(`select guarantee_sweep(1)`))).toBe(0);
      expect(run(`select source || ':' || error from guarantee_sweep_failures`)).toBe(
        "placement:a bad row"
      );
      // the next run leaves it out and saves the next one
      expect(Number(run(`select guarantee_sweep(1)`))).toBe(1);
      expect(live("user_invented_two")).toMatch(/^1200 /);
      // a day later it is tried again
      run(`update guarantee_sweep_failures set at = now() - interval '25 hours'`);
      run(`drop trigger refuse_1330 on guarantee_starts`);
      expect(Number(run(`select guarantee_sweep(1)`))).toBe(1);
      expect(live("user_invented_bad")).toMatch(/^1330 /);
    } finally {
      run(`drop trigger if exists refuse_1330 on guarantee_starts; drop function refuse_1330()`);
    }
  });

  it("an admin who read the report by eye types the score, in steps of 10, with a reason", () => {
    onPlan();
    const report = sendReport("2026-11-01", null, null);
    expect(review(report, "real", null)).toEqual({ ok: true, start: "none", why: "no_total" });
    expect(needs()).toBe(`${KID}:real`);
    const typed = (score: number, reason = "Read the score on the PDF by eye.") =>
      run(
        `select admin_set_guarantee_start('${KID}', null, 'admin', null, ${score},
           '${reason}', 'admin_invented')`
      );
    expect(() => typed(1205)).toThrow(/steps of 10/);
    expect(() => typed(1700)).toThrow(/steps of 10/);
    expect(() => typed(1210, "short")).toThrow(/reason/);
    typed(1210);
    expect(
      run(
        `select score || ' ' || source || ' ' || coalesce(source_id::text, 'none')
           from guarantee_starts where voided_at is null`
      )
    ).toBe("1210 admin none");
    expect(run(`select actor || ' ' || action from guarantee_start_events`)).toBe(
      "admin_invented set"
    );
    expect(needs()).toBe("");
  });

  it("an admin types the score for a student who exists only as a seat", () => {
    run(`insert into seat_reservations values ('${SEAT}', null, 'paid')`);
    run(
      `select admin_set_guarantee_start(null, '${SEAT}', 'admin', null, 1240,
         'Read the score on the PDF by eye.', 'admin_invented')`
    );
    expect(
      run(
        `select score || ' ' || source from guarantee_starts
          where reservation_id = '${SEAT}' and voided_at is null`
      )
    ).toBe("1240 admin");
    // only the admin's function saves a typed score: the saver refuses one on any other path
    expect(() =>
      run(`select set_guarantee_start('${KID}', null, 1250, 'admin', null, now(), 'sweep')`)
    ).toThrow(/steps of 10/);
  });

  it("a failure that cannot be recorded still never stops the sweep", () => {
    run(
      `insert into exam_sittings (student_id, form, completed_at, result) values
         ('user_invented_bad', 99, '2026-11-01T15:00:00Z', '{"total":1330}'),
         ('user_invented_two', 99, '2026-11-02T15:00:00Z', '{"total":1200}');
       create function refuse_1330() returns trigger language plpgsql as $$
         begin if new.score = 1330 then raise exception 'a bad row'; end if; return new; end $$;
       create trigger refuse_1330 before insert on guarantee_starts
         for each row execute function refuse_1330();
       create function refuse_record() returns trigger language plpgsql as $$
         begin raise exception 'cannot record'; end $$;
       create trigger refuse_record before insert on guarantee_sweep_failures
         for each row execute function refuse_record();`
    );
    try {
      expect(Number(run(`select guarantee_sweep()`))).toBe(1);
      expect(live("user_invented_two")).toMatch(/^1200 /);
    } finally {
      run(
        `drop trigger if exists refuse_1330 on guarantee_starts; drop function refuse_1330();
         drop trigger if exists refuse_record on guarantee_sweep_failures; drop function refuse_record();`
      );
    }
  });
});
