// 20261231200000 on a real Postgres, over every migration: a tutor or a teacher is deleted only once nobody counts on
// them, and what they wrote for a student stays. Made-up rows.
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run erase-staff.pg
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { dropDatabase, makeWholeDatabase, psql } from "@/test/pg/whole-database";

noteSkippedPg("erase-staff.pg.test.ts");
const DB = `erase_staff_test_${process.pid}`;
const NAME = "20261231200000_erase_staff";
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const q = (sql: string) => psql(DB, sql);
const erase = (n: number) => q(`select public.erase_staff('${id(n)}');`);
const SCHOOL = "00000000-0000-4000-8000-0000000000a1";

describe.skipIf(!process.env.CATALOG_POOL_PG)("on a real Postgres", () => {
  beforeAll(() => {
    makeWholeDatabase(DB);
    q(`insert into public.users (id, clerk_id, email, first_name, role) values
      ('${id(1)}', 'c_kid', 'one@example.com', 'Maya', 'student'),
      ('${id(2)}', 'c_tutor', 'two@example.com', 'Theo', 'tutor'),
      ('${id(3)}', 'c_admin', 'three@example.com', 'Dana', 'tutor'),
      ('${id(4)}', 'c_teacher', 'four@example.com', 'Ray', 'tutor');
      insert into public.tutor_assignments (tutor_user_id, student_user_id) values ('${id(2)}', '${id(1)}');
      insert into public.tutor_notes (tutor_user_id, student_user_id, body) values ('${id(2)}', '${id(1)}', 'Went well');
      insert into public.tutor_private_notes (tutor_user_id, student_user_id, body) values ('${id(2)}', '${id(1)}', 'Mine');
      insert into public.schools (id, name, free_until) values ('${SCHOOL}', 'Lakeside High', '2027-12-01');
      insert into public.school_members (school_id, user_id, role) values
        ('${SCHOOL}', '${id(3)}', 'admin'), ('${SCHOOL}', '${id(4)}', 'teacher');
      insert into public.school_classes (school_id, name, teacher_user_id, join_code)
        values ('${SCHOOL}', 'Period 2', '${id(4)}', 'LKV3PQ');`);
  }, 120_000);
  afterAll(() => void dropDatabase(DB));

  it("a tutor goes once their students have another, and the student keeps the status", () => {
    expect(() => erase(2)).toThrow(/erase_person: students/);
    q(`update public.tutor_assignments set ended_at = now();`);
    erase(2);
    erase(2);
    expect(q(`select first_name is null, email from public.users where id = '${id(2)}';`)).toBe(
      `t|deleted-${id(2)}@deleted.invalid`
    );
    expect(q("select body from public.tutor_notes;")).toBe("Went well");
    expect(q("select count(*) from public.tutor_private_notes;")).toBe("0");
  });

  it("a school keeps an admin, and a teacher's class waits for another", () => {
    expect(() => erase(3)).toThrow(/erase_person: school/);
    erase(4);
    expect(q("select teacher_user_id is null from public.school_classes;")).toBe("t");
    // nobody else is left there now
    erase(3);
    expect(q("select count(*) from public.school_members;")).toBe("0");
  });

  it("never a student, and only the server may call it; it goes on and comes back", () => {
    expect(() => erase(1)).toThrow(/erase_person: role/);
    const up = readFileSync(`supabase/migrations/${NAME}.sql`, "utf8");
    const down = readFileSync(`supabase/rollbacks/${NAME}.down.sql`, "utf8");
    for (const sql of [up, down, down, up]) q(sql);
    for (const who of ["anon", "authenticated"])
      expect(
        q(
          `select has_function_privilege('${who}', 'public.erase_staff(uuid, boolean)', 'execute');`
        )
      ).toBe("f");
  });
});
