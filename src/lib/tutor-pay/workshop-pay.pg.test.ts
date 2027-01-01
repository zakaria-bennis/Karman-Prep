// supabase/migrations/20270101123000_workshop_pay.sql on a real Postgres, over every migration: a workshop is said to
// be held once and paid once whatever the code does, and the undo never opens the way to paying one twice.
// Made-up rows.
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run workshop-pay.pg
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { dropDatabase, makeWholeDatabase, psql } from "@/test/pg/whole-database";

noteSkippedPg("workshop-pay.pg.test.ts");
const DB = `workshop_pay_test_${process.pid}`;
const q = (sql: string) => psql(DB, sql);
const file = (name: string) => readFileSync(`supabase/${name}`, "utf8");
const T = "00000000-0000-4000-8000-000000000001";
const W = "00000000-0000-4000-8000-0000000000f1";
const AT = "'2027-02-07T23:00:00Z', '2027-02-08T00:00:00Z'";
const held = () =>
  q(`insert into public.workshop_held (event_id, held_by_user_id, led_by_user_id, starts_at, ends_at)
    values ('${W}', '${T}', '${T}', ${AT});`);
const pay = () =>
  q(`insert into public.sessions (workshop_id, tutor_id, scheduled_start, scheduled_end, status, payout_status)
    values ('${W}', '${T}', ${AT}, 'completed', 'pending');`);

describe.skipIf(!process.env.CATALOG_POOL_PG)("workshop pay on Postgres", () => {
  beforeAll(() => {
    makeWholeDatabase(DB);
    q(`insert into public.users (id, clerk_id, email, first_name, role)
        values ('${T}', 'c_tutor', 'one@example.com', 'Theo', 'tutor');
      insert into public.live_events (id, kind, title, host_user_id, starts_at, ends_at)
        values ('${W}', 'workshop', 'Grammar', '${T}', ${AT});`);
  }, 120_000);
  afterAll(() => void dropDatabase(DB));

  it("is undone and put in again, and can run twice, while none was paid", () => {
    q(file("rollbacks/20270101124000_erase_staff_workshop_pay.down.sql"));
    q(file("rollbacks/20270101123000_workshop_pay.down.sql"));
    expect(q("select to_regclass('public.workshop_held') is null")).toBe("t");
    for (let i = 0; i < 2; i++) q(file("migrations/20270101123000_workshop_pay.sql"));
    q(file("migrations/20270101124000_erase_staff_workshop_pay.sql"));
  });

  it("is said once and paid once; other sessions are as they were", () => {
    held();
    expect(held).toThrow(/workshop_held_pkey/);
    pay();
    expect(pay).toThrow(/sessions_workshop_paid_once/);
    q("update public.sessions set payout_status = 'paid';");
    expect(pay).toThrow(/sessions_workshop_paid_once/);
    for (let i = 0; i < 2; i++)
      q(
        `insert into public.sessions (tutor_id, scheduled_start, scheduled_end) values ('${T}', ${AT});`
      );
  });

  it("is written by the server alone, and not changed afterwards", () => {
    const may = (who: string, what: string) =>
      q(`select has_table_privilege('${who}', 'public.workshop_held', '${what}')`);
    for (const what of ["select", "insert"]) expect(may("service_role", what)).toBe("t");
    for (const what of ["update", "delete"]) expect(may("service_role", what)).toBe("f");
    for (const who of ["anon", "authenticated"]) expect(may(who, "select")).toBe("f");
  });

  it("the undo keeps what stops a second pay once one was made", () => {
    q(file("rollbacks/20270101123000_workshop_pay.down.sql"));
    expect(pay).toThrow(/sessions_workshop_paid_once/);
    expect(held).toThrow(/workshop_held_pkey/);
  });
});
