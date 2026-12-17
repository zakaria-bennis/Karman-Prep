// public.student_test_dates (supabase/migrations/20261209120000_student_test_dates.sql) on a real
// Postgres: the backfill gives one row per saved date (passed ones too), a new account has none until
// its first save, one live row per student and date, removed rows kept as history, only the service
// role may touch it, and the rollback removes it.
//
// Runs only when CATALOG_POOL_PG names a Postgres it may create a throwaway database on, as psql
// arguments (as catalog-pool-rows.pg.test.ts):
//   CATALOG_POOL_PG="-h /path/to/socket-dir -p 5499 -U postgres" npx vitest run student-test-dates.pg
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const target = process.env.CATALOG_POOL_PG;
noteSkippedPg("student-test-dates.pg.test.ts");
const ROOT = path.resolve(__dirname, "../../..");
const DATABASE = `student_test_dates_test_${process.pid}`;
const work = target ? mkdtempSync(path.join(tmpdir(), "student-test-dates-")) : "";
const MIGRATION = "supabase/migrations/20261209120000_student_test_dates.sql";
const ROLLBACK = "supabase/rollbacks/20261209120000_student_test_dates.down.sql";

function psql(database: string, sql: string, role?: string) {
  const file = path.join(work, "run.sql");
  writeFileSync(file, `${role ? `set role ${role};\n` : ""}${sql}`);
  const args = [...target!.split(/\s+/).filter(Boolean), "-d", database, "-X", "-q", "-At"];
  const run = spawnSync("psql", [...args, "-v", "ON_ERROR_STOP=1", "-f", file], {
    encoding: "utf8",
    maxBuffer: 1 << 26,
  });
  if (run.status !== 0) throw new Error(run.stderr || `psql failed (${run.status})`);
  return run.stdout.trim();
}

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [ADA, BEN, CAL] = [id(1), id(2), id(3)];

const SETUP = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
-- as on Supabase: the service role is not held back by row level security (already so on a Supabase
-- Postgres, where only its own admin may change that role)
do $$ begin
  if not (select rolbypassrls from pg_roles where rolname = 'service_role') then
    alter role service_role bypassrls;
  end if;
end $$;
create table public.users (id uuid primary key, clerk_id text, sat_test_date date);
grant usage on schema public to service_role, anon, authenticated;
insert into public.users values
  ('${ADA}', 'user_ada', '2027-03-06'),
  ('${BEN}', 'user_ben', '2025-10-04'),
  ('${CAL}', 'user_cal', null);
`;

const add = (user: string, day: string) =>
  `insert into public.student_test_dates (user_id, test_date, source) values ('${user}', '${day}', 'student');`;

describe.skipIf(!target)("public.student_test_dates on Postgres", () => {
  beforeAll(() => {
    psql("postgres", `drop database if exists ${DATABASE}; create database ${DATABASE};`);
    psql(DATABASE, SETUP);
    // safe to run twice: the backfill adds nothing the second time
    psql(DATABASE, readFileSync(path.join(ROOT, MIGRATION), "utf8"));
    psql(DATABASE, readFileSync(path.join(ROOT, MIGRATION), "utf8"));
  }, 60_000);

  afterAll(() => {
    if (target) psql("postgres", `drop database if exists ${DATABASE};`);
  });

  it("backfills one legacy row per saved date, a passed one included, and none for no date", () => {
    expect(
      psql(
        DATABASE,
        `select user_id || ' ' || test_date || ' ' || source || ' ' || (removed_at is null)
           from public.student_test_dates order by user_id;`,
        "service_role"
      ).split("\n")
    ).toEqual([`${ADA} 2027-03-06 legacy true`, `${BEN} 2025-10-04 legacy true`]);
  });

  it("keeps one live row per student and date, and a removed one as history", () => {
    expect(() => psql(DATABASE, add(ADA, "2027-03-06"), "service_role")).toThrow(/duplicate key/);
    psql(
      DATABASE,
      `update public.student_test_dates set removed_at = now(), removed_by = '${ADA}'
         where user_id = '${ADA}' and test_date = '2027-03-06';
       ${add(ADA, "2027-03-06")}`,
      "service_role"
    );
    expect(
      psql(
        DATABASE,
        `select count(*) || ' ' || count(*) filter (where removed_at is null)
           from public.student_test_dates where user_id = '${ADA}';`,
        "service_role"
      )
    ).toBe("2 1");
    // a second date beside the first is allowed: the shape part D needs
    psql(DATABASE, add(ADA, "2027-05-01"), "service_role");
  });

  it("refuses an unknown source and a student who does not exist", () => {
    expect(() =>
      psql(
        DATABASE,
        `insert into public.student_test_dates (user_id, test_date, source) values ('${CAL}', '2027-03-06', 'browser');`,
        "service_role"
      )
    ).toThrow(/check constraint/);
    expect(() => psql(DATABASE, add(id(99), "2027-03-06"), "service_role")).toThrow(/foreign key/);
  });

  it("a new account has no row until its first save, which adds one live row naming who acted", () => {
    // made after the migration: nothing copies users into the table (no trigger, by design)
    psql(DATABASE, `insert into public.users values ('${id(5)}', 'user_eve', '2027-03-06');`);
    const rows = () =>
      psql(
        DATABASE,
        `select test_date || ' ' || source || ' ' || coalesce(added_by::text, 'nobody') || ' ' ||
                (removed_at is null)
           from public.student_test_dates where user_id = '${id(5)}' order by added_at;`,
        "service_role"
      );
    expect(rows()).toBe("");
    // what save-sat-date.ts sends for the cohort's date at a claim: added_by left empty
    psql(
      DATABASE,
      `insert into public.student_test_dates (user_id, test_date, source, added_by)
         values ('${id(5)}', '2027-03-06', 'reserve', null);`,
      "service_role"
    );
    expect(rows()).toBe("2027-03-06 reserve nobody true");
  });

  it("goes with the student's account, and a remover's account only clears removed_by", () => {
    psql(
      DATABASE,
      `insert into public.users values ('${id(4)}', 'user_dee', null);
       insert into public.student_test_dates (user_id, test_date, source, removed_by, removed_at)
         values ('${CAL}', '2027-03-06', 'tutor', '${id(4)}', now());
       delete from public.users where id = '${id(4)}';
       delete from public.users where id = '${BEN}';`
    );
    expect(
      psql(
        DATABASE,
        `select count(*) filter (where user_id = '${BEN}') || ' ' ||
                count(*) filter (where user_id = '${CAL}' and removed_by is null and removed_at is not null)
           from public.student_test_dates;`
      )
    ).toBe("0 1");
  });

  it("only the service role may read or write it, and the rollback removes it", () => {
    for (const [role, may] of [
      ["service_role", "true true"],
      ["anon", "false false"],
      ["authenticated", "false false"],
    ])
      expect(
        psql(
          DATABASE,
          `select has_table_privilege('${role}', 'public.student_test_dates', 'select') || ' ' ||
                  has_table_privilege('${role}', 'public.student_test_dates', 'insert');`
        )
      ).toBe(may);
    expect(
      psql(
        DATABASE,
        `select relrowsecurity from pg_class where oid = 'public.student_test_dates'::regclass;`
      )
    ).toBe("t");
    psql(DATABASE, readFileSync(path.join(ROOT, ROLLBACK), "utf8"));
    expect(psql(DATABASE, `select to_regclass('public.student_test_dates') is null;`)).toBe("t");
  });
});
