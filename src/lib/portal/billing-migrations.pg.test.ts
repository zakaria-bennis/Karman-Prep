// The two billing migrations of PR 406 on a real Postgres (review, 2026-12-17): the cancel state and
// reasons (20261216220000) and refunded extra hours (20261217040000). Only the service role may touch
// the reasons, even with Supabase's default grants to the signed-in and anonymous roles; each
// rollback takes away exactly what its migration added; and both migrations run twice safely.
//
// Runs only when CATALOG_POOL_PG names a Postgres it may create a throwaway database on, as psql
// arguments (as catalog-pool-rows.pg.test.ts):
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run billing-migrations.pg
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const target = process.env.CATALOG_POOL_PG;
noteSkippedPg("billing-migrations.pg.test.ts");
const ROOT = path.resolve(__dirname, "../../..");
const DATABASE = `billing_migrations_test_${process.pid}`;
const work = target ? mkdtempSync(path.join(tmpdir(), "billing-migrations-")) : "";
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");
const CANCEL = "20261216220000_plan_cancel_state_and_reasons";
const HOURS = "20261217040000_private_hour_refunds";
const up = (name: string) => read(`supabase/migrations/${name}.sql`);
const down = (name: string) => read(`supabase/rollbacks/${name}.down.sql`);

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

// as on Supabase: the signed-in and anonymous roles get every new table in public by default
const SETUP = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
grant usage on schema public to service_role, anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
create table public.subscriptions (id uuid primary key default gen_random_uuid(), user_id text);
create table public.private_hour_purchases (id uuid primary key default gen_random_uuid(), hours int);
insert into public.subscriptions (user_id) values ('user_ada');
insert into public.private_hour_purchases (hours) values (10);
`;

const columns = (table: string) =>
  psql(
    DATABASE,
    `select string_agg(column_name, ',' order by column_name) from information_schema.columns
     where table_schema = 'public' and table_name = '${table}';`
  );
const can = (role: string, privilege: string) =>
  psql(
    DATABASE,
    `select has_table_privilege('${role}', 'public.plan_cancellations', '${privilege}');`
  );

describe.skipIf(!target)("the billing migrations on Postgres", () => {
  beforeAll(() => {
    psql("postgres", `drop database if exists ${DATABASE}; create database ${DATABASE};`);
    psql(DATABASE, SETUP);
    psql(DATABASE, up(CANCEL));
    psql(DATABASE, up(HOURS));
  });
  afterAll(() => {
    if (target) psql("postgres", `drop database if exists ${DATABASE};`);
  });

  it("adds the cancel state with safe defaults, and the hours' refunded share at 0", () => {
    expect(
      psql(DATABASE, "select cancel_at_period_end, cancel_at is null from public.subscriptions;")
    ).toBe("f|t");
    expect(psql(DATABASE, "select refunded_cents from public.private_hour_purchases;")).toBe("0");
  });

  it("lets only the service role near the reasons, whatever the default grants", () => {
    for (const role of ["anon", "authenticated"])
      for (const privilege of ["select", "insert", "update", "delete"])
        expect(can(role, privilege)).toBe("f");
    expect(() => psql(DATABASE, "select * from public.plan_cancellations;", "anon")).toThrow(
      /permission denied/
    );
    expect(can("service_role", "insert")).toBe("t");
  });

  it("runs twice safely", () => {
    psql(DATABASE, up(CANCEL));
    psql(DATABASE, up(HOURS));
    expect(columns("subscriptions")).toBe("cancel_at,cancel_at_period_end,id,user_id");
  });

  it("each rollback takes away exactly what its migration added", () => {
    psql(DATABASE, down(HOURS));
    expect(columns("private_hour_purchases")).toBe("hours,id");
    psql(DATABASE, down(CANCEL));
    expect(columns("subscriptions")).toBe("id,user_id");
    expect(psql(DATABASE, "select to_regclass('public.plan_cancellations') is null;")).toBe("t");
    // and the rows that were there stay
    expect(psql(DATABASE, "select count(*) from public.subscriptions;")).toBe("1");
    expect(psql(DATABASE, "select count(*) from public.private_hour_purchases;")).toBe("1");
  });
});
