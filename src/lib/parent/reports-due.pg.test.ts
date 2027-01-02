// supabase/migrations/20270101020000_parent_reports_due.sql on a real Postgres: every family gets its evening
// report once, from the hour it chose in its own time zone, whatever a run before it did.
//
// Runs only when CATALOG_POOL_PG names a Postgres it may create a throwaway database on, as psql arguments:
//   CATALOG_POOL_PG="-h /path/to/socket-dir -p 5499 -U postgres" npx vitest run reports-due.pg
import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const target = process.env.CATALOG_POOL_PG;
noteSkippedPg("reports-due.pg.test.ts");
const ROOT = path.resolve(__dirname, "../../..");
const DATABASE = `reports_due_test_${process.pid}`;
const file = (name: string) => readFileSync(path.join(ROOT, "supabase", name), "utf8");
const NAME = "20270101020000_parent_reports_due";

const args = (database: string) => [
  ...target!.split(/\s+/).filter(Boolean),
  ..."-X -q -At -v ON_ERROR_STOP=1".split(" "),
  "-d",
  database,
];
function psql(database: string, sql: string) {
  const run = spawnSync("psql", args(database), { input: sql, encoding: "utf8" });
  if (run.status !== 0) throw new Error(run.stderr || `psql failed (${run.status})`);
  return run.stdout.trim();
}
const sql = (text: string) => psql(DATABASE, text);

const SETUP = `
do $$ declare r text; begin
  foreach r in array array['service_role', 'anon', 'authenticated'] loop
    if not exists (select 1 from pg_roles where rolname = r) then execute 'create role ' || r; end if;
  end loop;
end $$;
create table public.users (id int primary key, clerk_id text, email text, first_name text, last_name text, time_zone text);
create table public.parent_student_links (parent_user_id int, student_user_id int, created_at timestamptz);
create table public.parent_email_settings (parent_user_id int primary key, daily_email_time text);
create table public.parent_daily_email_log (parent_user_id int, student_user_id int, report_day date,
  status text not null default 'sending', created_at timestamptz not null default now(),
  constraint parent_daily_email_log_status_check check (status in ('sending', 'sent', 'failed')),
  primary key (parent_user_id, student_user_id, report_day));`;

/** 8 PM on Jan 6 in Chicago, 9 PM in New York, 6 PM in Los Angeles. */
const EIGHT = "2027-01-07T02:00:00Z";
const at = (minutes: number) => new Date(Date.parse(EIGHT) + minutes * 60_000).toISOString();
const call = (when: string, most: number, take = true) =>
  `select waiting, (select coalesce(string_agg(f ->> 'parent_id', ',' order by (f ->> 'parent_id')::int), '') from jsonb_array_elements(families) f)
   from public.parent_reports_due('${when}', ${most}, ${take});`;
const due = (when: string, most = 100, take = true) => sql(call(when, most, take));
/** Parent n of student n + 1000. */
const family = (n: number, zone: string | null, time?: string | null) =>
  sql(`insert into public.users values (${n}, 'p${n}', 'p${n}@example.invalid', 'P', null, ${zone ? `'${zone}'` : "null"}),
      (${n + 1000}, 's${n}', null, 'Kid', null, null);
    insert into public.parent_student_links values (${n}, ${n + 1000}, '2026-12-01');
    ${time === undefined ? "" : `insert into public.parent_email_settings values (${n}, ${time ? `'${time}'` : "null"});`}`);

describe.skipIf(!target)("parent_reports_due on Postgres", () => {
  beforeAll(() => {
    psql("postgres", `create database ${DATABASE}`);
    sql(SETUP);
    for (let i = 0; i < 2; i++) sql(file(`migrations/${NAME}.sql`));
  });
  afterAll(() => psql("postgres", `drop database if exists ${DATABASE}`));
  beforeEach(() =>
    sql(
      "truncate public.users, public.parent_student_links, public.parent_email_settings, public.parent_daily_email_log"
    )
  );

  it("takes those whose own hour has come: 8 PM unless they chose another, never one who said no", () => {
    family(1, "America/Chicago");
    family(2, null); // none saved is Central
    family(3, "Mars/Olympus"); // as the code reads a made-up one
    family(4, "America/New_York");
    family(5, "America/Los_Angeles");
    family(6, "America/Los_Angeles", "18:00");
    family(7, "America/Chicago", null);
    family(8, "America/Chicago", "20:30");
    expect(due(at(-1))).toBe("1|4");
    const sent = () => sql("update public.parent_daily_email_log set status = 'sent'");
    expect(due(EIGHT)).toBe("4|1,2,3,6");
    sent();
    expect(due(at(30))).toBe("1|8");
    sent();
    expect(due(at(60))).toBe("0|");
  });

  it("goes on for two hours, and not past the day", () => {
    family(1, "America/Chicago");
    family(2, "America/Chicago", "22:00");
    expect(due(at(119), 1)).toBe("1|1");
    family(3, "America/Chicago");
    expect(due(at(120))).toBe("1|2");
    sql("truncate public.parent_daily_email_log");
    expect(due(at(239))).toBe("1|2");
    sql("truncate public.parent_daily_email_log");
    expect(due(at(241))).toBe("0|");
  });

  it("gives each family once, a few at a time, also to two runs at the same moment", async () => {
    sql(`insert into public.users select n, 'p' || n, 'p@example.invalid', 'P', null, 'America/Chicago' from generate_series(1, 400) n;
      insert into public.parent_student_links select n, n, '2026-12-01' from generate_series(1, 400) n;`);
    const run = () =>
      new Promise<string>((done) => {
        const p = spawn("psql", args(DATABASE));
        let out = "";
        p.stdout.on("data", (d) => (out += d));
        p.on("close", () => done(out));
        p.stdin.end(call(EIGHT, 50).repeat(6));
      });
    const taken = (await Promise.all([run(), run(), run()])).flatMap((out) =>
      out
        .trim()
        .split("\n")
        .flatMap((l) => l.split("|")[1].split(",").filter(Boolean))
    );
    expect(new Set(taken).size).toBe(taken.length);
    for (let i = 0; i < 9; i++)
      taken.push(...due(EIGHT, 50).split("|")[1].split(",").filter(Boolean));
    expect(taken).toHaveLength(400);
  });

  it("takes up again what a run left or could not send, three times at most, and nothing else", () => {
    for (const n of [1, 2, 3]) family(n, "America/Chicago");
    expect(due(EIGHT)).toBe("3|1,2,3");
    sql(
      "update public.parent_daily_email_log set status = 'sent' where parent_user_id = 1; update public.parent_daily_email_log set status = 'failed' where parent_user_id = 2"
    );
    expect(due(at(9))).toBe("0|");
    expect(due(at(11))).toBe("2|2,3");
    sql("update public.parent_daily_email_log set status = 'skipped' where parent_user_id = 2");
    expect(due(at(22))).toBe("1|3");
    expect(due(at(33))).toBe("0|");
  });

  it("does not write in the evening to a parent who joined after their hour", () => {
    family(1, "America/Chicago");
    sql(`update public.parent_student_links set created_at = '${at(5)}'`);
    expect(due(at(10))).toBe("0|");
    expect(due(at(24 * 60))).toBe("1|1");
  });

  it("only counts on a dry run", () => {
    family(1, "America/Chicago");
    expect(due(EIGHT, 0, false)).toBe("1|");
    expect(sql("select count(*) from public.parent_daily_email_log")).toBe("0");
  });

  it("is the server's alone, and is undone whole", () => {
    for (const role of ["anon", "authenticated"])
      expect(
        sql(
          `select has_function_privilege('${role}', 'public.parent_reports_due(timestamptz, int, boolean)', 'execute')`
        )
      ).toBe("f");
    sql(file(`rollbacks/${NAME}.down.sql`));
    sql("insert into public.parent_daily_email_log values (1, 2, '2027-01-01', 'sent')");
    sql(file(`migrations/${NAME}.sql`));
  });
});
