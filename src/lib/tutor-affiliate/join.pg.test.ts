// 20270101093000 on a real Postgres, over every migration: joining with a code is done whole or not at all, and
// a replaced code lets nobody in. Made-up rows.
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run join.pg
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { dropDatabase, makeWholeDatabase, psql } from "@/test/pg/whole-database";

noteSkippedPg("join.pg.test.ts");
const DB = `tutor_code_join_test_${process.pid}`;
const id = (n: number) => `00000000-0000-4000-8000-0000000000${n}`;
const q = (sql: string) => psql(DB, sql);
const [STUDENT, OTHER, GROUP_A, GROUP_B, CODE_A, CODE_B] = [11, 12, 21, 22, 31, 32].map(id);
const join = (student: string, code: string, leaves: string | null = null) =>
  q(`select id from public.tutor_affiliate_join('${student}', '${code}',
       ${leaves ? `'${leaves}'` : "null"});`);
/** The groups a student is in, then the tutors whose Pro they hold. */
const now = (student: string) =>
  q(`select (select string_agg(affiliate_id::text, ',') from public.tutor_affiliate_redemptions
              where student_user_id = '${student}' and removed_at is null),
            (select string_agg(g.sponsor_user_id, ',') from public.plan_grants g
               join public.users u on u.clerk_id = g.user_id
              where u.id = '${student}' and g.revoked_at is null);`);

describe.skipIf(!process.env.CATALOG_POOL_PG)("joining with a tutor's code", () => {
  let first = "";
  beforeAll(() => {
    makeWholeDatabase(DB);
    q(`insert into public.users (id, clerk_id, email, role) values
         ('${STUDENT}', 'c_student', 's@example.com', 'student'),
         ('${OTHER}', 'c_other', 'o@example.com', 'student'),
         ('${id(13)}', 'c_a', 'a@example.com', 'affiliate_tutor'),
         ('${id(14)}', 'c_b', 'b@example.com', 'affiliate_tutor');
       insert into public.tutor_affiliates (id, tutor_user_id, seat_limit) values
         ('${GROUP_A}', '${id(13)}', 40), ('${GROUP_B}', '${id(14)}', 1);
       insert into public.tutor_affiliate_codes (id, affiliate_id, code) values
         ('${CODE_A}', '${GROUP_A}', 'AAAA-AAAA'), ('${CODE_B}', '${GROUP_B}', 'BBBB-BBBB');`);
  }, 120_000);
  afterAll(() => void dropDatabase(DB));

  it("makes the link and gives Pro", () => {
    first = join(STUDENT, CODE_A);
    expect(now(STUDENT)).toBe(`${GROUP_A}|c_a`);
  });

  it("leaves the old tutor and Pro as they were when the new group is full", () => {
    const seat = join(OTHER, CODE_B);
    expect(() => join(STUDENT, CODE_B, first)).toThrow("tutor_affiliate_seat_limit_reached");
    expect(now(STUDENT)).toBe(`${GROUP_A}|c_a`);
    q(`update public.tutor_affiliate_redemptions set removed_at = now(), removed_by = 'tutor'
       where id = '${seat}';`);
  });

  it("does the same when Pro can't be given", () => {
    q(
      `alter table public.plan_grants add constraint no_b check (sponsor_user_id <> 'c_b') not valid;`
    );
    expect(() => join(STUDENT, CODE_B, first)).toThrow("no_b");
    expect(now(STUDENT)).toBe(`${GROUP_A}|c_a`);
    q(`alter table public.plan_grants drop constraint no_b;`);
  });

  it("switches both together, and ends no one else's link", () => {
    join(STUDENT, CODE_B, first);
    expect(now(STUDENT)).toBe(`${GROUP_B}|c_b`);
    const theirs = q(`select id from public.tutor_affiliate_redemptions
                      where student_user_id = '${STUDENT}' and removed_at is null;`);
    join(OTHER, CODE_A, theirs);
    expect(now(STUDENT)).toBe(`${GROUP_B}|c_b`);
  });

  it("refuses a code the tutor has replaced, in the function and in a plain insert", () => {
    q(`select public.tutor_affiliate_replace_code('${GROUP_B}', 'CCCC-CCCC');
       update public.tutor_affiliates set seat_limit = 40 where id = '${GROUP_B}';
       update public.tutor_affiliate_redemptions set removed_at = now(), removed_by = 'student'
        where student_user_id = '${OTHER}' and removed_at is null;`);
    expect(() => join(OTHER, CODE_B)).toThrow("tutor_affiliate_code_retired");
    expect(() =>
      q(`insert into public.tutor_affiliate_redemptions (affiliate_id, code_id, student_user_id)
         values ('${GROUP_B}', '${CODE_B}', '${OTHER}');`)
    ).toThrow("tutor_affiliate_code_retired");
  });

  it("only the server may call it", () => {
    const may = (role: string) =>
      q(
        `select has_function_privilege('${role}', 'public.tutor_affiliate_join(uuid, uuid, uuid)', 'execute');`
      );
    expect(["anon", "authenticated", "service_role"].map(may)).toEqual(["f", "f", "t"]);
  });
});
