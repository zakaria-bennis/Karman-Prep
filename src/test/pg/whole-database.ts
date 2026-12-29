// An empty copy of the whole database on a real Postgres: a few stand-ins for what Supabase itself brings,
// then every migration in order. For the proofs that need more tables than are worth writing out.
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const DIR = path.resolve(__dirname, "../../../supabase/migrations");
const target = (process.env.CATALOG_POOL_PG ?? "").split(/\s+/).filter(Boolean);

export function psql(database: string, sql: string): string {
  const args = [...target, "-d", database, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-f", "-"];
  const run = spawnSync("psql", args, { encoding: "utf8", input: sql });
  if (run.status !== 0) throw new Error(run.stderr || `psql failed (${run.status})`);
  return run.stdout.trim();
}

const SUPABASE = (database: string) => `
do $$ declare r text; begin
  foreach r in array array['anon', 'authenticated', 'service_role', 'authenticator'] loop
    if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I', r); end if;
  end loop;
end $$;
create schema auth; create schema storage; create schema extensions;
create function auth.role() returns text language sql stable as $$ select 'service_role'::text $$;
create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
create table storage.buckets (id text primary key, name text, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text, owner uuid);
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
create publication supabase_realtime;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create extension pgcrypto with schema extensions;
create extension pg_trgm with schema extensions;
alter database ${database} set search_path = public, extensions;
`;

export function makeWholeDatabase(database: string): void {
  dropDatabase(database);
  psql("postgres", `create database ${database};`);
  psql(database, SUPABASE(database));
  // a right that came with Postgres 17, which is what the live database runs
  const old = Number(psql(database, "show server_version_num;")) < 170000;
  for (const file of readdirSync(DIR).sort()) {
    const sql = readFileSync(path.join(DIR, file), "utf8");
    try {
      psql(database, old ? sql.replace(/,('?)MAINTAIN\1/g, "") : sql);
    } catch (e) {
      throw new Error(`${file}: ${(e as Error).message}`);
    }
  }
}

export const dropDatabase = (database: string) =>
  psql("postgres", `drop database if exists ${database} with (force);`);
