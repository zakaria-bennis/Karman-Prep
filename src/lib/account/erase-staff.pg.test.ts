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
const CLASS = "20270101121000_erase_staff_class_pay";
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

  it("a status an outside tutor never sent goes; the words that went out stay", () => {
    q(`insert into public.users (id, clerk_id, email, first_name, role)
        values ('${id(9)}', 'c_outside', 'nine@example.com', 'Priya', 'affiliate_tutor');
      insert into public.tutor_own_sessions
        (tutor_user_id, student_user_id, starts_at, minutes, status_draft, status_sent_text, status_sent_how) values
        ('${id(9)}', '${id(1)}', now() - interval '2 days', 60, '{"text": "Not sent"}', null, null),
        ('${id(9)}', '${id(1)}', now() - interval '9 days', 60, null, 'Sent words', 'karman');`);
    erase(9);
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

    it("a class kept as a student's own booking stops it neither for a status nor for a missed one", () => {
      for (const tier of ["small_group", "group"])
        for (const status of ["completed", "no_show"]) {
          one({ status });
          refused(status === "completed" ? "status" : "missed");
          q(`update public.bookings set plan_tier = '${tier}';`);
          goes();
        }
    });

    it("a class with no pay record yet stops it, unless nobody is paid for it", () => {
      const C = "00000000-0000-4000-8000-0000000000e1";
      const SEEN = "00000000-0000-4000-8000-0000000000e2";
      const day = (x: { hoursAgo?: number; held?: boolean; status?: string; pay?: string }) =>
        `insert into public.sessions (cohort_id, tutor_id, scheduled_start, scheduled_end, status, payout_status, held_at)
          values ('${C}', '${id(5)}', ${sat(x.hoursAgo ?? 300)}, '${x.status ?? "scheduled"}',
            '${x.pay ?? "not_eligible"}', ${x.held === false ? "null" : "now()"});`;
      const only = (x: Parameters<typeof day>[0]) =>
        q(`delete from public.bookings; delete from public.sessions; ${day(x)}`);
      q(`update public.tutor_pay_settings set classes_from = now() - interval '30 days';
        insert into public.cohorts (id, name, tier, sat_date, max_size, tutor_user_id, status)
          values ('${C}', 'March', 'small_group', (select min(test_date) from public.sat_dates), 5, '${id(5)}', 'completed');`);
      only({});
      refused("class");
      // nobody has said yet, this week; longer ago, it was not held
      only({ held: false, hoursAgo: 3 });
      refused("class");
      only({ held: false });
      goes();
      // the attendance says it was held
      q(`insert into public.class_attendance (session_id, student_user_id, present)
        select id, '${id(1)}', false from public.sessions;`);
      refused("class");
      for (const x of [{ status: "cancelled" }, { pay: "paid" }, { hoursAgo: 24 * 40 }]) {
        only(x);
        goes();
      }
      // on the calendar twice, and paid
      q(`delete from public.sessions; begin; ${day({})} ${day({ pay: "paid" })} commit;`);
      goes();
      only({});
      q(`insert into public.schools (id, name, free_until) values ('${SEEN}', 'Hill High', '2027-12-01');
        insert into public.school_members (school_id, user_id, role) values ('${SEEN}', '${id(5)}', 'teacher');`);
      goes();
      q("delete from public.school_members; update public.cohorts set tier = 'group';");
      goes();
      q("delete from public.sessions; delete from public.cohorts;");
    }, 30_000);

    it("a workshop they led that was held, with no pay record yet, stops it", () => {
      const W = "00000000-0000-4000-8000-0000000000f1";
      const AT = "now() - interval '5 hours', now() - interval '4 hours'";
      q(`delete from public.bookings; delete from public.sessions;
        update public.tutor_pay_settings set classes_from = now() - interval '30 days';
        insert into public.live_events (id, kind, title, host_user_id, starts_at, ends_at)
          values ('${W}', 'workshop', 'Grammar', '${id(5)}', ${AT});`);
      // nobody has said yet, this week; longer ago, called off, or led by somebody else, it is not owed
      const now = (change: string) => q(`update public.live_events set ${change};`);
      refused("workshop");
      now("cancelled_at = now()");
      goes();
      now(`cancelled_at = null, host_user_id = '${id(1)}'`);
      goes();
      now(
        `host_user_id = '${id(5)}', starts_at = now() - interval '170 hours', ends_at = now() - interval '169 hours'`
      );
      goes();
      now("starts_at = now() - interval '168 hours', ends_at = now() - interval '167 hours'");
      refused("workshop");
      q(`insert into public.schools (id, name, free_until) values ('${W}', 'Hill High', '2027-12-01');
        insert into public.school_members (school_id, user_id, role) values ('${W}', '${id(5)}', 'teacher');`);
      goes();
      q("delete from public.school_members where user_id = '" + id(5) + "';");
      now("starts_at = now() + interval '1 hour', ends_at = now() + interval '2 hours'");
      goes();
      q(`insert into public.workshop_held (event_id, led_by_user_id, starts_at, ends_at)
        values ('${W}', '${id(5)}', ${AT}); update public.live_events set host_user_id = null;`);
      refused("workshop");
      q("update public.live_events set cancelled_at = now();");
      goes();
      q("update public.live_events set cancelled_at = null;");
      q("update public.tutor_pay_settings set classes_from = now();");
      goes();
      q(`update public.tutor_pay_settings set classes_from = now() - interval '30 days';
        insert into public.sessions (workshop_id, tutor_id, scheduled_start, scheduled_end, status, payout_status)
          values ('${W}', '${id(5)}', ${AT}, 'completed', 'pending');`);
      refused("pay");
      q("update public.sessions set payout_status = 'paid';");
      goes();
      q(
        "delete from public.sessions; delete from public.workshop_held; delete from public.live_events;"
      );
    }, 30_000);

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

  describe("a tutor who was a student before", () => {
    const C = (n: number) => `00000000-0000-4000-8000-0000000000d${n}`;
    beforeAll(() =>
      q(`insert into public.users (id, clerk_id, email, first_name, role, sat_test_date, goal_sat_score) values
          ('${id(7)}', 'c_was', 'seven@example.com', 'Omar', 'tutor', '2025-06-07', 1500),
          ('${id(8)}', 'c_old', 'eight@example.com', 'Ines', 'tutor', null, null);
        insert into public.student_settings (user_id) values ('${id(7)}');
        insert into public.student_streak_saves (student_id, day) values ('c_was', '2025-05-01');
        insert into public.diagnostic_results (user_id, score_range_low, score_range_high) values ('${id(7)}', 1200, 1300);
        insert into public.cohorts (id, name, tier, sat_date, max_size, tutor_user_id, status) values
          ('${C(1)}', 'Sat in', 'group', (select min(test_date) from public.sat_dates), 8, '${id(8)}', 'completed'),
          ('${C(2)}', 'Taught', 'group', (select max(test_date) from public.sat_dates), 8, '${id(7)}', 'completed');
        insert into public.cohort_members (cohort_id, user_id) values ('${C(1)}', '${id(7)}');
        insert into public.chat_channels (id, slack_channel_id, cohort_id, channel_type, display_name) values
          ('${C(3)}', 's1', '${C(1)}', 'cohort_chat', 'a'), ('${C(4)}', 's2', '${C(2)}', 'cohort_chat', 'b');
        insert into public.chat_messages (slack_message_ts, message_type, channel_id, sender_id, content, display_name_override, media_urls) values
          ('1', 'cohort_message', '${C(3)}', '${id(7)}', 'as a student', 'Omar', '{p_x/1.png}'),
          ('2', 'cohort_message', '${C(4)}', '${id(7)}', 'as a tutor', 'Omar', '{p_x/2.png}');
        insert into public.direct_messages (sender_id, recipient_id, content) values
          ('${id(7)}', '${id(8)}', 'to my tutor'), ('${id(8)}', '${id(7)}', 'from my tutor'),
          ('${id(7)}', '${id(1)}', 'to my student'), ('${id(1)}', '${id(7)}', 'from my student');`)
    );

    it("waits for a session of their own that is coming up, and stays a tutor", () => {
      q(`insert into public.bookings (id, student_id, tutor_id, scheduled_start, scheduled_end, plan_tier, status)
        values ('${C(5)}', '${id(7)}', '${id(8)}', now() + interval '1 day', now() + interval '25 hours', 'private', 'scheduled');`);
      expect(() => q(`select public.erase_staff('${id(7)}', true);`)).toThrow(
        /erase_person: session/
      );
      q(`update public.bookings set status = 'completed', note = 'what was said',
        scheduled_start = now() - interval '400 days', scheduled_end = now() - interval '399 days' where id = '${C(5)}';`);
      q(`select public.erase_staff('${id(7)}', true);`);
      expect(
        q(`select role, first_name, sat_test_date from public.users where id = '${id(7)}';`)
      ).toBe("tutor|Omar|2025-06-07");
      expect(q("select count(*) from public.student_settings;")).toBe("1");
    });

    it("loses all of that as a student does, and their own students keep what they wrote", () => {
      for (const _ of [1, 2]) {
        erase(7);
        for (const t of ["student_settings", "student_streak_saves", "diagnostic_results"])
          expect(q(`select count(*) from public.${t};`), t).toBe("0");
        expect(
          q(`select role, first_name is null, sat_test_date is null, goal_sat_score is null
            from public.users where id = '${id(7)}';`)
        ).toBe("tutor|t|t|t");
        expect(q(`select note is null from public.bookings where id = '${C(5)}';`)).toBe("t");
        expect(
          q(`select content, media_urls, display_name_override is null from public.chat_messages
            order by slack_message_ts;`)
        ).toBe("Message deleted|{}|t\nas a tutor|{p_x/2.png}|t");
        expect(q("select content from public.direct_messages order by lower(content);")).toBe(
          "from my student\nMessage deleted\nMessage deleted\nto my student"
        );
      }
    });
  });

  it("never a student, and only the server may call it; it goes on and comes back", () => {
    expect(() => erase(1)).toThrow(/erase_person: role/);
    const up = readFileSync(`supabase/migrations/${NAME}.sql`, "utf8");
    const down = readFileSync(`supabase/rollbacks/${NAME}.down.sql`, "utf8");
    for (const sql of [up, down, down, up]) q(sql);
    const up2 = readFileSync(`supabase/migrations/${CLASS}.sql`, "utf8");
    const down2 = readFileSync(`supabase/rollbacks/${CLASS}.down.sql`, "utf8");
    for (const sql of [up2, down2, down2, up2]) q(sql);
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
