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
const WAY = "20261231210000_application_account";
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
    // paid by invoice, with nobody else in it yet
    q("update public.schools set paid_at = now();");
    expect(() => erase(3)).toThrow(/erase_person: school/);
    q("update public.schools set paid_at = null;");
    expect(q("select teacher_user_id is null from public.school_classes;")).toBe("t");
    // nobody else is left there now
    erase(3);
    expect(q("select count(*) from public.school_members;")).toBe("0");
  });

  it("a status an outside tutor never sent goes; the words that went out stay", () => {
    q(`insert into public.users (id, clerk_id, email, first_name, role)
        values ('${id(7)}', 'c_outside', 'seven@example.com', 'Priya', 'affiliate_tutor');
      insert into public.tutor_own_sessions
        (tutor_user_id, student_user_id, starts_at, minutes, status_draft, status_sent_text, status_sent_how) values
        ('${id(7)}', '${id(1)}', now() - interval '2 days', 60, '{"text": "Not sent"}', null, null),
        ('${id(7)}', '${id(1)}', now() - interval '9 days', 60, null, 'Sent words', 'karman');`);
    erase(7);
    expect(
      q("select status_draft is null, status_sent_text from public.tutor_own_sessions order by 2;")
    ).toBe("t|Sent words\nt|");
  });

  describe("pay still open", () => {
    const refused = (why: string) =>
      expect(() => q(`select public.erase_staff('${id(5)}', true);`), why).toThrow(
        new RegExp(`erase_person: ${why}`)
      );
    const goes = () => q(`select public.erase_staff('${id(5)}', true);`);
    const S = "00000000-0000-4000-8000-0000000000b1";
    const B = "00000000-0000-4000-8000-0000000000c1";
    const sat = (hoursAgo: number) =>
      `now() - interval '${hoursAgo + 1} hours', now() - interval '${hoursAgo} hours'`;
    /** One session of this tutor: the booking, its pay record, and what was decided about it. */
    const one = (x: {
      status: string;
      sent?: boolean;
      pay?: string;
      held?: boolean;
      was?: string;
      settled?: boolean;
      hoursAgo?: number;
    }) =>
      q(`delete from public.bookings; delete from public.sessions;
        ${
          x.pay
            ? `insert into public.sessions (id, tutor_id, scheduled_start, scheduled_end, status, payout_status, payout_amount, pay_held_at)
        values ('${S}', '${id(5)}', ${sat(x.hoursAgo ?? 3)}, '${x.status === "no_show" ? "no_show" : "completed"}', '${x.pay}', 50, ${x.held ? "now()" : "null"});`
            : ""
        }
        insert into public.bookings (id, student_id, tutor_id, scheduled_start, scheduled_end, plan_tier, status, recap_email_sent, session_id)
        values ('${B}', '${id(1)}', '${id(5)}', ${sat(x.hoursAgo ?? 3)}, 'private', '${x.status}', ${!!x.sent}, ${x.pay ? `'${S}'` : "null"});
        ${
          x.was
            ? `insert into public.session_attendance (booking_id, outcome, settled_at)
        values ('${B}', '${x.was}', ${x.settled === false ? "null" : "now()"});`
            : ""
        }`);

    beforeAll(() =>
      q(`insert into public.users (id, clerk_id, email, first_name, role)
        values ('${id(5)}', 'c_paid', 'five@example.com', 'Nora', 'tutor');`)
    );
    afterAll(() => q("delete from public.bookings; delete from public.sessions;"));

    it("counts a missed session as it does one that was held, until it is paid", () => {
      for (const status of ["completed", "no_show"]) {
        const sent = status === "completed";
        const was = sent ? "held" : "missed";
        for (const pay of ["pending", "requested", "approved"]) {
          one({ status, sent, pay, was });
          refused("pay");
        }
        one({ status, sent, pay: "pending", held: true, was });
        refused("pay");
        one({ status, sent, pay: "paid", was });
        goes();
      }
    });

    it("a session that is over with no status sent stops it", () => {
      one({ status: "completed", was: "held" });
      refused("status");
      // just over, and not decided yet
      one({ status: "scheduled", hoursAgo: 0 });
      refused("status");
      one({ status: "completed", was: "held", pay: "not_eligible" });
      refused("status");
      one({ status: "cancelled" });
      goes();
    });

    it("a missed session the hourly job has still to pay stops it", () => {
      one({ status: "no_show" });
      refused("missed");
      // longer ago than that job looks
      one({ status: "no_show", hoursAgo: 24 * 8 });
      goes();
    });

    it("one the founder has not decided stops it; one he decided was not held does not", () => {
      for (const was of ["unclear", "tutor_absent"]) {
        one({ status: "scheduled", was, settled: false });
        refused("undecided");
      }
      for (const was of ["tutor_absent", "not_held"]) {
        one({ status: "scheduled", was });
        goes();
        one({ status: "scheduled", sent: true, pay: "pending", held: true, was });
        goes();
        // he took the hold off: it is owed again
        one({ status: "scheduled", sent: true, pay: "pending", was });
        refused("pay");
      }
    });
  });

  it("their application goes with them, by the account or the exact email, and nobody else's", () => {
    q(`insert into public.users (id, clerk_id, email, first_name, role)
        values ('${id(6)}', 'c_dana', 'dana_w@example.com', 'Dana', 'tutor');
      insert into public.tutor_applications (id, name, email, phone, status, account_user_id) values
        ('${id(1)}', 'Dana West', 'Dana_W@example.com', '555 0100', 'accepted', null),
        ('${id(2)}', 'Dana West', 'before@example.com', null, 'accepted', '${id(6)}'),
        ('${id(3)}', 'Dana West', 'danaxw@example.com', null, 'new', null),
        ('${id(4)}', 'Dana West', 'dana_w@example.com.example', null, 'new', '${id(1)}');
      insert into public.admin_activity (admin_id, action, subject, words) values
        (null, 'application', 'apply:${id(1)}', 'Dana West: Accepted'),
        (null, 'application', 'apply:${id(3)}', 'Dana West: Call');`);
    q(`select public.erase_staff('${id(6)}', true);`);
    expect(q("select count(*) from public.tutor_applications;")).toBe("4");
    erase(6);
    expect(q("select id from public.tutor_applications order by id;")).toBe(`${id(3)}\n${id(4)}`);
    expect(
      q("select words from public.admin_activity where action = 'application' order by subject;")
    ).toBe("Deleted\nDana West: Call");
  });

  it("never a student, and only the server may call it; it goes on and comes back", () => {
    expect(() => erase(1)).toThrow(/erase_person: role/);
    const up = readFileSync(`supabase/migrations/${NAME}.sql`, "utf8");
    const down = readFileSync(`supabase/rollbacks/${NAME}.down.sql`, "utf8");
    for (const sql of [up, down, down, up]) q(sql);
    const way = readFileSync(`supabase/migrations/${WAY}.sql`, "utf8");
    const back = readFileSync(`supabase/rollbacks/${WAY}.down.sql`, "utf8");
    for (const sql of [way, back, back, way]) q(sql);
    for (const who of ["anon", "authenticated"])
      expect(
        q(
          `select has_function_privilege('${who}', 'public.erase_staff(uuid, boolean)', 'execute');`
        )
      ).toBe("f");
  });
});
