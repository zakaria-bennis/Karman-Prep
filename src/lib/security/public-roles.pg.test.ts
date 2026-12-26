// The two closing migrations of 2026-12-22 on a real Postgres: the public roles hold no table rights,
// now or on a table made later (20261222209000), and nobody can list the public buckets
// (20261222209100). The service role keeps everything, and both run twice safely.
//
// Runs only when CATALOG_POOL_PG names a Postgres it may create a throwaway database on, as psql
// arguments (as catalog-pool-rows.pg.test.ts):
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run public-roles.pg
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const target = process.env.CATALOG_POOL_PG;
noteSkippedPg("public-roles.pg.test.ts");
const ROOT = path.resolve(__dirname, "../../..");
const DATABASE = `public_roles_test_${process.pid}`;
const read = (file: string) => readFileSync(path.join(ROOT, "supabase", file), "utf8");
const TABLES = "20261222209000_public_roles_hold_no_tables";
const BUCKETS = "20261222209100_public_buckets_not_listed";
const up = (name: string) => read(`migrations/${name}.sql`);
const down = (name: string) => read(`rollbacks/${name}.down.sql`);

function psql(database: string, sql: string) {
  const args = [...target!.split(/\s+/).filter(Boolean), "-d", database, "-X", "-q", "-At"];
  const run = spawnSync("psql", [...args, "-v", "ON_ERROR_STOP=1", "-f", "-"], {
    encoding: "utf8",
    input: sql,
  });
  if (run.status !== 0) throw new Error(run.stderr || `psql failed (${run.status})`);
  return run.stdout.trim();
}

// as on Supabase: both public roles get every right on every new table by default
const SETUP = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
grant usage on schema public to service_role, anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
create table public.bookings (id int);
create table public.chat_messages (id int);
create table public.direct_messages (id int);
create view public.booking_ids as select id from public.bookings;
create function public.refresh_tutor_earnings_summary() returns void language sql as 'select';
create schema storage;
create table storage.objects (bucket_id text);
create policy "question-images public read" on storage.objects for select using (bucket_id = 'question-images');
create policy "node-videos public read" on storage.objects for select using (bucket_id = 'node-videos');
create policy "kept" on storage.objects for select using (false);
`;

/** Every right this role holds on a table or view in public: "bookings:SELECT,...". */
const held = (role: string) =>
  psql(
    DATABASE,
    `select string_agg(table_name || ':' || privilege_type, ' ' order by table_name, privilege_type)
     from information_schema.role_table_grants where table_schema = 'public' and grantee = '${role}';`
  );
const canRefresh = (role: string) =>
  psql(
    DATABASE,
    `select has_function_privilege('${role}', 'public.refresh_tutor_earnings_summary()', 'execute');`
  );
const policies = () =>
  psql(DATABASE, "select string_agg(policyname, ', ' order by policyname) from pg_policies;");

describe.skipIf(!target)("the public roles after the closing migrations", () => {
  beforeAll(() => {
    psql("postgres", `drop database if exists ${DATABASE};`);
    psql("postgres", `create database ${DATABASE};`);
    psql(DATABASE, SETUP);
    // twice: a second run changes nothing
    for (const name of [TABLES, BUCKETS, TABLES, BUCKETS]) psql(DATABASE, up(name));
  });
  afterAll(() => {
    if (target) psql("postgres", `drop database if exists ${DATABASE};`);
  });

  it("hold nothing but the read Chat's live updates listen with", () => {
    expect(held("anon")).toBe("chat_messages:SELECT direct_messages:SELECT");
    expect(held("authenticated")).toBe("");
  });

  it("hold nothing on a table made later, while the service role holds it all", () => {
    psql(DATABASE, "create table public.made_later (id int);");
    expect(held("anon")).not.toContain("made_later");
    expect(held("authenticated")).toBe("");
    for (const right of ["SELECT", "INSERT", "UPDATE", "DELETE"])
      expect(held("service_role")).toContain(`made_later:${right}`);
    expect(held("service_role")).toContain("bookings:SELECT");
  });

  it("cannot refresh the earnings summary, which the server still can", () => {
    expect([canRefresh("anon"), canRefresh("authenticated")]).toEqual(["f", "f"]);
    expect(canRefresh("service_role")).toBe("t");
  });

  it("cannot list the public buckets, and every other policy stays", () => {
    expect(policies()).toBe("kept");
  });

  it("each rollback puts back what it says", () => {
    psql(DATABASE, down(BUCKETS));
    expect(policies()).toBe("kept, node-videos public read, question-images public read");
    psql(DATABASE, down(TABLES));
    psql(DATABASE, "create table public.after_rollback (id int);");
    expect(held("anon")).toContain("after_rollback:SELECT");
    expect(held("anon")).not.toContain("bookings");
    expect(canRefresh("anon")).toBe("t");
  });
});
