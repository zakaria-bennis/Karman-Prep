// Migration 20261208230000_guarantee_starts.sql on a real Postgres: the guarantee's start is saved once,
// at the first official event, and nothing but the admin's void changes it (founder, 2026-12-08: a
// number a parent has seen never moves; a sent report counts right away). The reviewer's scenarios on
// PR 472, one by one. Same harness as daily-candidates.pg.test.ts, in a throwaway database:
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run guarantee-starts.pg
// Invented people and ids.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { GUARANTEE } from "@/lib/marketing/offer";
import { noteSkippedPg } from "@/test/pg/skipped-note";

const target = process.env.CATALOG_POOL_PG;
noteSkippedPg("guarantee-starts.pg.test.ts");
const ROOT = path.resolve(__dirname, "../../..");
const MIGRATION = "20261208230000_guarantee_starts.sql";
const DATABASE = `guarantee_starts_test_${process.pid}`;
const work = target ? mkdtempSync(path.join(tmpdir(), "guarantee-starts-")) : "";

function psql(database: string, sql: string) {
  const file = path.join(work, "run.sql");
  writeFileSync(file, sql);
  const run = spawnSync(
    "psql",
    [
      ...target!.split(/\s+/).filter(Boolean),
      ...["-d", database, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-f", file],
    ],
    { encoding: "utf8" }
  );
  if (run.status !== 0) throw new Error(run.stderr || `psql failed (${run.status})`);
  return run.stdout.trim();
}
const run = (sql: string) => psql(DATABASE, sql);

// only the columns the migration reads or writes, as the real tables have them
const SCHEMA = `
create schema if not exists auth;
create or replace function auth.role() returns text language sql as $$ select 'service_role' $$;
create table public.seat_reservations (id uuid primary key, clerk_user_id text, status text);
create table public.exam_sittings (
  id uuid primary key default gen_random_uuid(), student_id text not null, form smallint not null,
  completed_at timestamptz, result jsonb, coins int);
create table public.score_reports (
  id uuid primary key default gen_random_uuid(), student_clerk_id text, reservation_id uuid,
  kind text not null, created_at timestamptz not null default now(),
  read_total int, read_reading_writing int, read_math int, read_test_date date, read_name text,
  verdict text, flags jsonb, model_note text, model text, checked_at timestamptz,
  student_total int, corrected_at timestamptz, review_verdict text, reviewed_at timestamptz);
`;
const migration = () => readFileSync(path.join(ROOT, "supabase/migrations", MIGRATION), "utf8");

const KID = "user_invented_kid";
/** The live start, as score, source and the day it was set. */
const live = () =>
  run(
    `select score || ' ' || source || ' ' || to_char(set_at at time zone 'UTC', 'YYYY-MM-DD')
       from guarantee_starts where voided_at is null and student_clerk_id = '${KID}'`
  );
const events = () => Number(run(`select count(*) from guarantee_start_events`));

/** A report sent on `day`, then its check saved: event 2. */
function sendReport(day: string, total: number | null, testDate: string | null, kid = KID) {
  const id = run(
    `insert into score_reports (student_clerk_id, kind, created_at)
     values ('${kid}', 'before', '${day}T15:00:00Z') returning id`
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

describe.skipIf(!target)("the guarantee start is saved once", () => {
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
      `truncate guarantee_start_events, guarantee_starts, score_reports, exam_sittings, seat_reservations cascade`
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
    run(`select clear_report_start('${report}', 'admin_invented')`);
    expect(live()).toBe("1200 report 2026-11-01");
  });

  it("repeated real clicks change nothing and log nothing", () => {
    const report = sendReport("2026-11-01", 1200, "2026-10-04");
    const before = events();
    for (let i = 0; i < 3; i++) run(`select clear_report_start('${report}', 'admin_invented')`);
    expect(live()).toBe("1200 report 2026-11-01");
    expect(events()).toBe(before);
  });

  it("a correction after the report counted leaves the saved start alone", () => {
    const report = sendReport("2026-11-01", 1200, "2026-10-04");
    run(
      `update score_reports set student_total = 1000, corrected_at = now(),
         flags = '[{"code":"corrected"}]', verdict = 'needs-look' where id = '${report}'`
    );
    run(`select clear_report_start('${report}', 'admin_invented')`);
    expect(live()).toBe("1200 report 2026-11-01");
  });

  it("a second, lower report never replaces the first", () => {
    sendReport("2026-11-01", 1200, "2026-10-04");
    sendReport("2026-11-02", 1010, "2026-10-04");
    expect(live()).toBe("1200 report 2026-11-01");
  });

  it("a fake verdict after counting leaves the start; only the void removes it", () => {
    const report = sendReport("2026-11-01", 1200, "2026-10-04");
    run(
      `update score_reports set review_verdict = 'fake', reviewed_at = now() where id = '${report}'`
    );
    expect(live()).toBe("1200 report 2026-11-01");
    const start = run(`select id from guarantee_starts where voided_at is null`);
    expect(() => run(`select void_guarantee_start('${start}', 'short', 'a', null, null)`)).toThrow(
      /reason/
    );
    run(
      `select void_guarantee_start('${start}', 'The report was edited, ruled fake.', 'admin_invented', null, null)`
    );
    expect(live()).toBe("");
    expect(
      run(`select action || ' ' || reason from guarantee_start_events where action = 'void'`)
    ).toBe("void The report was edited, ruled fake.");
    // a real start that arrives later is saved
    finishPlacement("2026-11-10", { total: 1130 });
    expect(live()).toBe("1130 placement 2026-11-10");
  });

  it("void and replace takes the same student's finished placement exam, and only theirs", () => {
    sendReport("2026-11-01", 1200, "2026-10-04");
    const mine = finishPlacement("2026-11-03", { total: 1150 });
    const theirs = finishPlacement("2026-11-03", { total: 1400 }, "user_invented_other");
    const start = run(
      `select id from guarantee_starts where voided_at is null and student_clerk_id = '${KID}'`
    );
    expect(() =>
      run(
        `select void_guarantee_start('${start}', 'Wrong student on report.', 'a', 'placement', '${theirs}')`
      )
    ).toThrow(/replacement/);
    // the failed call voided nothing
    expect(live()).toBe("1200 report 2026-11-01");
    run(
      `select void_guarantee_start('${start}', 'Wrong student on report.', 'a', 'placement', '${mine}')`
    );
    expect(live()).toBe("1150 placement 2026-11-03");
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

  it("a report with no readable total saves nothing until an admin says real", () => {
    const report = sendReport("2026-11-01", null, null);
    expect(live()).toBe("");
    run(
      `update score_reports set student_total = 1180, corrected_at = now() where id = '${report}'`
    );
    expect(live()).toBe("");
    run(`select clear_report_start('${report}', 'admin_invented')`);
    expect(live()).toMatch(/^1180 report /);
  });

  it("an SAT older than the written months waits for an admin; one just inside counts", () => {
    const months = GUARANTEE.baselineMonths;
    const inside = new Date(Date.UTC(2026, 10, 1));
    inside.setUTCMonth(inside.getUTCMonth() - months);
    const day = (d: Date) => d.toISOString().slice(0, 10);
    const outside = new Date(inside);
    outside.setUTCDate(outside.getUTCDate() - 1);
    sendReport("2026-11-01", 1200, day(outside));
    expect(live()).toBe("");
    sendReport("2026-11-01", 1210, day(inside));
    expect(live()).toBe("1210 report 2026-11-01");
  });

  it("a report with no readable test date waits for an admin", () => {
    const report = sendReport("2026-11-01", 1200, null);
    expect(live()).toBe("");
    run(`select clear_report_start('${report}', 'admin_invented')`);
    expect(live()).toMatch(/^1200 report /);
  });

  it("a report from a paid seat counts for the seat, and the account never gets a second start", () => {
    run(
      `insert into seat_reservations values ('00000000-0000-4000-8000-0000000000c1', null, 'paid')`
    );
    const id = run(
      `insert into score_reports (reservation_id, kind, created_at)
       values ('00000000-0000-4000-8000-0000000000c1', 'before', '2026-11-01T15:00:00Z') returning id`
    );
    run(
      `select 1 from save_report_check('${id}', 1240, null, null, '2026-10-04', null, 'looks-real', '[]', null, null)`
    );
    run(
      `update seat_reservations set clerk_user_id = '${KID}', status = 'placed'
        where id = '00000000-0000-4000-8000-0000000000c1'`
    );
    finishPlacement("2026-11-03", { total: 1150 });
    expect(run(`select score || ' ' || source from guarantee_starts where voided_at is null`)).toBe(
      "1240 report"
    );
  });

  it("finishing the same sitting twice saves once", () => {
    const id = finishPlacement("2026-11-01", { total: 1150 });
    expect(
      run(`select complete_exam_sitting('${id}', '{"total":1300}', 10, '2026-11-02T15:00:00Z')`)
    ).toBe("f");
    expect(live()).toBe("1150 placement 2026-11-01");
  });

  it("the backfill saves today's starts, earliest first, and a second run changes nothing", () => {
    run(
      `insert into exam_sittings (student_id, form, completed_at, result)
         values ('${KID}', 99, '2026-11-03T15:00:00Z', '{"total":1150}');
       insert into score_reports (student_clerk_id, kind, created_at, read_total, read_test_date)
         values ('${KID}', 'before', '2026-11-01T15:00:00Z', 1200, '2026-10-04')`
    );
    run(migration());
    expect(live()).toBe("1200 report 2026-11-01");
    const n = events();
    run(migration());
    expect(events()).toBe(n);
  });

  it("no one but the service role may call the functions", () => {
    const grants = run(
      `select string_agg(distinct grantee, ',' order by grantee) from information_schema.routine_privileges
        where routine_name in ('set_guarantee_start','save_report_check','complete_exam_sitting',
                               'clear_report_start','void_guarantee_start')
          and grantee in ('anon','authenticated','PUBLIC')`
    );
    expect(grants).toBe("");
  });
});
