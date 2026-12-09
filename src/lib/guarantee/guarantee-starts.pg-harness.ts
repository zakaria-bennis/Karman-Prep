// The throwaway Postgres for the guarantee start's tests (migration 20261208230000_guarantee_starts.sql):
// psql on the host or inside the local Supabase container, the minimal tables the migration reads,
// and the helpers the scenarios share. Each test file opens its own database, named for it.
// Invented people and ids.
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach } from "vitest";

const container = process.env.PG_DOCKER_CONTAINER;
export const pgTarget = process.env.CATALOG_POOL_PG ?? (container ? "-U postgres" : undefined);
const target = pgTarget;

export function pgHarness(name: string) {
  const ROOT = path.resolve(__dirname, "../../..");
  const MIGRATION = "20261208230000_guarantee_starts.sql";
  const DATABASE = `guarantee_${name}_test_${process.pid}`;
  const work = target ? mkdtempSync(path.join(tmpdir(), `guarantee-${name}-`)) : "";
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
  create table public.plan_grants (user_id text, plan_id text, revoked_at timestamptz, expires_at timestamptz);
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
  const onPlan = (kid = KID, expiresAt: string | null = null) =>
    run(
      `insert into plan_grants (user_id, plan_id, revoked_at, expires_at) values ('${kid}', 'cohort', null, ${
        expiresAt ? `'${expiresAt}'` : "null"
      })`
    );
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
    const id = run(
      `insert into exam_sittings (student_id, form) values ('${kid}', 99) returning id`
    );
    run(
      `select complete_exam_sitting('${id}', '${JSON.stringify(result)}', 10, '${day}T15:00:00Z')`
    );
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
    const last = new Date(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)
    ).getUTCDate();
    first.setUTCDate(Math.min(d!, last));
    return first.toISOString().slice(0, 10);
  }
  const dayBefore = (day: string) => {
    const d = new Date(`${day}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  };

  /** Opens the database for this file before its tests, empties it before each, drops it after. */
  function setup() {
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
  }

  return {
    setup,
    run,
    runAsync,
    wait,
    migration,
    KID,
    SEAT,
    live,
    events,
    startId,
    review,
    adminSet,
    onPlan,
    needs,
    sendReport,
    finishPlacement,
    breakStartSaves,
    monthsBefore,
    dayBefore,
  };
}
