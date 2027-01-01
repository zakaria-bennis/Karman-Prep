// supabase/migrations/20270101120000_class_pay.sql on a real Postgres: a class is paid once whatever the code does,
// a rate that changes is remembered, and the undo takes it all away.
//
// Runs only when CATALOG_POOL_PG names a Postgres it may create a throwaway database on, as psql arguments:
//   CATALOG_POOL_PG="-h /path/to/socket-dir -p 5499 -U postgres" npx vitest run class-pay.pg
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { dropDatabase, psql } from "@/test/pg/whole-database";

noteSkippedPg("class-pay.pg.test.ts");
const DATABASE = `class_pay_test_${process.pid}`;
const sql = (text: string) => psql(DATABASE, text);
const file = (name: string) =>
  readFileSync(path.resolve(__dirname, "../../../supabase", name), "utf8");

const SETUP = `
do $$ declare r text; begin
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if not exists (select 1 from pg_roles where rolname = r) then execute 'create role ' || r; end if;
  end loop;
end $$;
-- as Supabase sets it up: a new table is open to all three until a migration says otherwise
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
create table public.users (id uuid primary key default gen_random_uuid(), name text, role text,
  hourly_rate numeric(8, 2));
create table public.bookings (id serial primary key, session_id int, cohort_id int, plan_tier text);
create table public.sessions (id serial primary key, cohort_id int, scheduled_start timestamptz not null,
  payout_status varchar(20) not null default 'not_eligible');
create table public.tutor_pay_settings (id boolean primary key, needs_approval boolean);
insert into public.tutor_pay_settings values (true, true);
insert into public.users (name, role, hourly_rate) values ('A', 'tutor', 35);
insert into public.sessions (cohort_id, scheduled_start) values
  (1, '2027-02-09'), (1, '2027-02-09'), (1, '2027-02-16'), (null, '2027-02-09'), (null, '2027-02-09');`;

describe.skipIf(!process.env.CATALOG_POOL_PG)("class pay on Postgres", () => {
  beforeAll(() => {
    psql("postgres", `create database ${DATABASE}`);
    sql(SETUP);
    for (let i = 0; i < 2; i++) sql(file("migrations/20270101120000_class_pay.sql"));
  });
  afterAll(() => void dropDatabase(DATABASE));

  it("begins when it is put in", () =>
    expect(
      sql("select classes_from > now() - interval '5 minutes' from public.tutor_pay_settings")
    ).toBe("t"));

  it("refuses a second pay record for the same class, and only that", () => {
    const pay = (id: number) =>
      sql(`update public.sessions set payout_status = 'pending' where id = ${id}`);
    pay(1);
    expect(() => pay(2)).toThrow(/sessions_class_paid_once/);
    for (const id of [3, 4, 5]) pay(id);
    sql("update public.sessions set payout_status = 'paid' where id = 1");
    expect(() => pay(2)).toThrow(/sessions_class_paid_once/);
  });

  it("keeps what a rate was before each change, and nothing when it stays", () => {
    sql("update public.users set hourly_rate = 50; update public.users set hourly_rate = 50;");
    sql("update public.users set name = 'B'; update public.users set hourly_rate = null;");
    expect(
      sql("select string_agg(was::text, ',' order by id) from public.tutor_rate_changes")
    ).toBe("35.00,50.00");
  });

  it("keeps what a tutor's role was, and nothing about a student's", () => {
    sql("delete from public.tutor_rate_changes; update public.users set role = 'student';");
    sql("update public.users set role = 'parent'; update public.users set role = null;");
    expect(sql("select role_was from public.tutor_rate_changes")).toBe("tutor");
  });

  it("lets the server read the old rates, and nobody change them or anyone else see them", () => {
    const may = (who: string, what: string) =>
      sql(`select has_table_privilege('${who}', 'public.tutor_rate_changes', '${what}')`);
    expect(may("service_role", "select")).toBe("t");
    for (const what of ["insert", "update", "delete"]) expect(may("service_role", what)).toBe("f");
    for (const who of ["anon", "authenticated"]) expect(may(who, "select")).toBe("f");
  });

  it("does not wait long for a table in use, and leaves no limit behind", () => {
    const up = file("migrations/20270101120000_class_pay.sql");
    expect(up).toContain("set lock_timeout = '5s'");
    expect(up.indexOf("set lock_timeout = '5s'")).toBeLessThan(up.indexOf("alter table"));
    expect(sql(`${up}\nshow lock_timeout;`)).toBe("0");
  });

  it("refuses pay for a class kept as a student's own booking, and not for a Private session", () => {
    const name = "20270101122000_class_booking_no_pay";
    for (let i = 0; i < 2; i++) sql(file(`migrations/${name}.sql`));
    const pay = (booking: string) =>
      sql(`begin; delete from public.bookings;
        update public.sessions set payout_status = 'not_eligible' where id = 4;
        insert into public.bookings (session_id, cohort_id, plan_tier) values (4, ${booking});
        update public.sessions set payout_status = 'pending' where id = 4; commit;`);
    for (const of of ["null, 'small_group'", "null, 'group'", "1, 'private'"])
      expect(() => pay(of), of).toThrow(/a class booking makes no pay/);
    pay("null, 'private'");
    // what follows is not stopped
    sql(
      "update public.bookings set plan_tier = 'group'; update public.sessions set payout_status = 'paid' where id = 4;"
    );
    sql(file(`rollbacks/${name}.down.sql`));
    pay("null, 'small_group'");
  });

  it("is undone", () => {
    sql(file("rollbacks/20270101120000_class_pay.down.sql"));
    sql("update public.users set hourly_rate = 60");
    expect(sql("select to_regclass('public.tutor_rate_changes') is null")).toBe("t");
  });
});
