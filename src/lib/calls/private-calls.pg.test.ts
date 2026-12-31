// 20261231120000 on a real Postgres, over every migration: one family per call time, who may read it, and
// what deleting a person does to it. Made-up rows.
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run private-calls.pg
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { dropDatabase, makeWholeDatabase, psql } from "@/test/pg/whole-database";

noteSkippedPg("private-calls.pg.test.ts");
const DB = `private_calls_test_${process.pid}`;
const NAME = "20261231120000_private_calls";
const USER = "00000000-0000-4000-8000-000000000001";
const q = (sql: string) => psql(DB, sql);
let n = 0;
const book = (at: string, email = "dana@example.com", user = "null") =>
  q(`insert into public.private_calls (starts_at, ends_at, name, email, phone, key_hash, user_id)
     values ('${at}', '${at}'::timestamptz + interval '20 minutes', 'Dana', '${email}', '+15125550142',
       'k${++n}', ${user}) returning id;`);

describe.skipIf(!process.env.CATALOG_POOL_PG)("on a real Postgres", () => {
  beforeAll(() => {
    makeWholeDatabase(DB);
    q(`insert into public.users (id, clerk_id, email, role, phone)
       values ('${USER}', 'c_one', 'one@example.com', 'parent', '+15125550142');`);
  }, 120_000);
  beforeEach(() => void q("delete from public.private_calls;"));
  afterAll(() => void dropDatabase(DB));

  it("refuses a second family at the same time, and a call that would run into another", () => {
    book("2027-03-05T19:00:00-06:00");
    for (const at of ["19:00", "18:45", "19:15"])
      expect(() => book(`2027-03-05T${at}:00-06:00`, "sam@example.com"), at).toThrow(
        /private_calls_one_family/
      );
    // the same moment said in another time zone is the same moment
    expect(() => book("2027-03-05T20:00:00-05:00")).toThrow(/private_calls_one_family/);
    book("2027-03-05T19:30:00-06:00", "sam@example.com");
  });

  it("frees the time when the call is canceled or moved, and lets a call move onto its own time", () => {
    const id = book("2027-03-05T19:00:00-06:00");
    q(`update public.private_calls set starts_at = starts_at + interval '15 minutes',
         ends_at = ends_at + interval '15 minutes' where id = '${id}';`);
    const other = book("2027-03-05T18:45:00-06:00", "sam@example.com");
    q(`update public.private_calls set canceled_at = now() where id = '${other}';`);
    book("2027-03-05T18:45:00-06:00", "lee@example.com");
    expect(() =>
      q(`update public.private_calls set canceled_at = null where id = '${other}';`)
    ).toThrow(/private_calls_one_family/);
  });

  it("is closed to everyone but the server", () => {
    expect(
      q(`select c.relrowsecurity, has_table_privilege('anon', c.oid, 'select'),
           has_table_privilege('authenticated', c.oid, 'select,insert,update,delete'),
           has_table_privilege('service_role', c.oid, 'select')
         from pg_class c where c.oid = 'public.private_calls'::regclass;`)
    ).toBe("t|f|f|t");
  });

  it("deleting a person deletes their calls, by account and by email, and empties the phone", () => {
    book("2027-03-05T19:00:00-06:00", "work@example.com", `'${USER}'`);
    book("2027-03-06T19:00:00-06:00", "One@example.com");
    book("2027-03-07T19:00:00-06:00", "else@example.com");
    q(`select public.erase_person('${USER}');`);
    expect(q("select email from public.private_calls;")).toBe("else@example.com");
    expect(q(`select phone is null from public.users where id = '${USER}';`)).toBe("t");
  });

  it("deleting a person still deletes what they and the tutor wrote, after every migration", () => {
    const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
    const people = () =>
      q(`insert into public.users (id, clerk_id, email, role) values
           ('${id(2)}', 'c_mum', 'mum@example.com', 'parent'), ('${id(3)}', 'c_kid', 'kid@example.com', 'student'),
           ('${id(4)}', 'c_tutor', 'tutor@example.com', 'tutor') on conflict (id) do nothing;
         insert into public.tutor_parent_messages
           (parent_user_id, student_user_id, tutor_user_id, author_user_id, author_role, body)
           values ('${id(2)}', '${id(3)}', '${id(4)}', '${id(2)}', 'parent', 'hello');`);
    const left = () => q("select count(*) from public.tutor_parent_messages;");
    people();
    q(`select public.erase_person('${id(2)}');`);
    expect(left()).toBe("0");
    people();
    q(`select public.erase_person('${id(3)}');`);
    expect(left()).toBe("0");
    // and with this migration undone, the version before it is back
    q(readFileSync(`supabase/rollbacks/${NAME}.down.sql`, "utf8"));
    people();
    q(`select public.erase_person('${id(3)}');`);
    expect(left()).toBe("0");
    q(readFileSync(`supabase/migrations/${NAME}.sql`, "utf8"));
  });

  it("goes on and comes back twice, and the older function still works without it", () => {
    const up = readFileSync(`supabase/migrations/${NAME}.sql`, "utf8");
    const down = readFileSync(`supabase/rollbacks/${NAME}.down.sql`, "utf8");
    for (const sql of [up, down, down]) q(sql);
    q(`select public.erase_person('${USER}');`);
    for (const sql of [up, up]) q(sql);
    book("2027-03-05T19:00:00-06:00");
  });
});
