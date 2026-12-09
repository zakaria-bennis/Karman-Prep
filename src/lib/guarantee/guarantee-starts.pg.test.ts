// Migration 20261208230000_guarantee_starts.sql on a real Postgres: the guarantee's start is saved once,
// one per student, at the first official event, and only the admin's void or set changes it (founder,
// 2026-12-08: a number a parent has seen never moves; a sent report counts right away). The reviewer's
// scenarios on PR 472, one by one, in a throwaway database that is dropped afterwards. Either:
//   PG_DOCKER_CONTAINER=supabase_db_karman-local npx vitest run guarantee-starts.pg   (no psql needed)
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run guarantee-starts.pg
// Invented people and ids.
import { describe, expect, it } from "vitest";
import { GUARANTEE } from "@/lib/marketing/offer";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { pgHarness, pgTarget } from "./guarantee-starts.pg-harness";

if (!process.env.PG_DOCKER_CONTAINER) noteSkippedPg("guarantee-starts.pg.test.ts");
const {
  setup,
  run,
  runAsync,
  wait,
  migration,
  KID,
  SEAT,
  live,
  events,
  startId,
  review,
  adminSet,
  onPlan,
  needs,
  sendReport,
  finishPlacement,
  breakStartSaves,
  monthsBefore,
  dayBefore,
} = pgHarness("starts");

describe.skipIf(!pgTarget)("the guarantee start is saved once, one per student", () => {
  setup();

  it("keeps the SQL months equal to the written term", () => {
    expect(Number(run(`select guarantee_baseline_months()`))).toBe(GUARANTEE.baselineMonths);
  });

  it("H1: day 1 report at 1200, day 3 placement at 1150, day 5 admin says real: stays 1200", () => {
    const report = sendReport("2026-11-01", 1200, "2026-10-04");
    expect(live()).toBe("1200 report 2026-11-01");
    finishPlacement("2026-11-03", { total: 1150 });
    expect(live()).toBe("1200 report 2026-11-01");
    expect(review(report, "real")).toMatchObject({ ok: true, start: "already", is_start: true });
    expect(live()).toBe("1200 report 2026-11-01");
  });

  it("repeated real clicks change nothing and log nothing", () => {
    const report = sendReport("2026-11-01", 1200, "2026-10-04");
    const before = events();
    for (let i = 0; i < 3; i++) review(report, "real");
    expect(live()).toBe("1200 report 2026-11-01");
    expect(events()).toBe(before);
  });

  it("a correction after the report counted leaves the saved start alone", () => {
    const report = sendReport("2026-11-01", 1200, "2026-10-04");
    run(
      `update score_reports set student_total = 1000, corrected_at = now(),
         flags = '[{"code":"corrected"}]', verdict = 'needs-look' where id = '${report}'`
    );
    review(report, "real");
    expect(live()).toBe("1200 report 2026-11-01");
  });

  it("a second, lower report never replaces the first", () => {
    sendReport("2026-11-01", 1200, "2026-10-04");
    sendReport("2026-11-02", 1010, "2026-10-04");
    expect(live()).toBe("1200 report 2026-11-01");
  });

  it("fake keeps the start; the void removes it; after it only an admin sets the next one", () => {
    onPlan();
    const report = sendReport("2026-11-01", 1200, "2026-10-04");
    expect(review(report, "fake")).toEqual({ ok: true, is_start: true });
    expect(live()).toBe("1200 report 2026-11-01");
    const start = startId();
    expect(() =>
      run(`select void_guarantee_start('${start}', 'short', 'a', null, null, null)`)
    ).toThrow(/reason/);
    run(
      `select void_guarantee_start('${start}', 'The report was edited, ruled fake.', 'admin_invented', null, null, null)`
    );
    expect(live()).toBe("");
    expect(
      run(`select action || ' ' || reason from guarantee_start_events where action = 'void'`)
    ).toBe("void The report was edited, ruled fake.");
    // no event and no sweep saves one by itself; the admin's list shows the student
    const placement = finishPlacement("2026-11-10", { total: 1130 });
    sendReport("2026-11-11", 1150, "2026-10-04");
    expect(Number(run(`select guarantee_sweep()`))).toBe(0);
    expect(live()).toBe("");
    expect(needs()).toBe(`${KID}:voided`);
    // the admin sets it, with a reason
    expect(() => adminSet({ kid: KID }, "placement", placement, 1130, "x")).toThrow(/reason/);
    adminSet({ kid: KID }, "placement", placement, 1130, "Placement exam taken after the void.");
    expect(live()).toMatch(/^1130 placement /);
    expect(needs()).toBe("");
    expect(() =>
      adminSet({ kid: KID }, "placement", placement, 1130, "A second one while one is live.")
    ).toThrow(/already live/);
  });

  it("the admin's set refuses another student's exam, and takes a report under the student's seat", () => {
    run(`insert into seat_reservations values ('${SEAT}', '${KID}', 'placed')`);
    const theirs = finishPlacement("2026-11-03", { total: 1400 }, "user_invented_other");
    const seatReport = run(
      `insert into score_reports (reservation_id, kind, created_at, read_total)
       values ('${SEAT}', 'before', '2026-11-01T15:00:00Z', 1240) returning id`
    );
    expect(() =>
      adminSet({ kid: KID }, "placement", theirs, 1400, "Not this student at all.")
    ).toThrow(/not this student/);
    adminSet({ kid: KID }, "report", seatReport, 1240, "The seat report was checked.");
    expect(live()).toMatch(/^1240 report /);
  });

  it("void and replace takes the same student's finished placement exam, and only theirs", () => {
    sendReport("2026-11-01", 1200, "2026-10-04");
    const mine = finishPlacement("2026-11-03", { total: 1150 });
    const theirs = finishPlacement("2026-11-03", { total: 1400 }, "user_invented_other");
    const start = startId();
    expect(() =>
      run(
        `select void_guarantee_start('${start}', 'Wrong student on report.', 'a', 'placement', '${theirs}', 1400)`
      )
    ).toThrow(/replacement/);
    // the failed call voided nothing
    expect(live()).toBe("1200 report 2026-11-01");
    run(
      `select void_guarantee_start('${start}', 'Wrong student on report.', 'a', 'placement', '${mine}', 1150)`
    );
    expect(live()).toBe("1150 placement 2026-11-03");
  });

  it("void and replace takes another of the student's reports, one filed under their seat included", () => {
    run(`insert into seat_reservations values ('${SEAT}', '${KID}', 'paid')`);
    sendReport("2026-11-01", 1200, "2026-10-04");
    const seatReport = run(
      `insert into score_reports (reservation_id, kind, created_at, read_total)
       values ('${SEAT}', 'before', '2026-11-02T15:00:00Z', 1180) returning id`
    );
    run(
      `select void_guarantee_start('${startId()}', 'The first report was the wrong student.', 'a',
         'report', '${seatReport}', 1180)`
    );
    expect(live()).toBe("1180 report 2026-11-02");
    expect(
      run(`select string_agg(action, ',' order by at, action desc) from guarantee_start_events`)
    ).toBe("set,void,replace");
  });

  it("ties: two events at the same moment save one start", () => {
    sendReport("2026-11-01", 1200, "2026-10-04");
    finishPlacement("2026-11-01", { total: 1150 });
    expect(Number(run(`select count(*) from guarantee_starts where voided_at is null`))).toBe(1);
    expect(live()).toBe("1200 report 2026-11-01");
  });

  it("a placement exam with no total saves nothing", () => {
    finishPlacement("2026-11-01", { total: null });
    expect(live()).toBe("");
  });

  it("real on a report with no total says so and saves nothing; once corrected, real saves it", () => {
    const report = sendReport("2026-11-01", null, null);
    expect(live()).toBe("");
    expect(review(report, "real", null)).toEqual({ ok: true, start: "none", why: "no_total" });
    run(
      `update score_reports set student_total = 1180, corrected_at = now() where id = '${report}'`
    );
    expect(live()).toBe("");
    expect(review(report, "real")).toEqual({ ok: true, start: "set", score: 1180 });
    expect(live()).toMatch(/^1180 report /);
  });

  it("a failed real saves neither the verdict nor a start", () => {
    const report = sendReport("2026-11-01", 1200, "2025-01-04"); // too old: waits for an admin
    breakStartSaves();
    try {
      expect(() => review(report, "real")).toThrow(/broken on purpose/);
      expect(run(`select coalesce(review_verdict, 'none') from score_reports`)).toBe("none");
      expect(live()).toBe("");
    } finally {
      run(migration());
    }
  });

  it("an SAT older than the written months waits for an admin; one just inside counts", () => {
    const inside = monthsBefore("2026-11-01", GUARANTEE.baselineMonths);
    sendReport("2026-11-01", 1200, dayBefore(inside));
    expect(live()).toBe("");
    sendReport("2026-11-01", 1210, inside);
    expect(live()).toBe("1210 report 2026-11-01");
  });

  it("counts months back from the last day of a long month as the calendar does", () => {
    // Aug 31 less six months is Feb 28, 2026
    const sent = "2026-08-31";
    const inside = GUARANTEE.baselineMonths === 6 ? "2026-02-28" : null;
    if (!inside) return;
    sendReport(sent, 1200, "2026-02-27");
    expect(live()).toBe("");
    sendReport(sent, 1210, inside);
    expect(live()).toBe("1210 report 2026-08-31");
  });

  it("counts from the Central day of an evening US send, not the UTC day", () => {
    // 03:00 UTC on Nov 1 is 10 pm on Oct 31 in Chicago: the window starts Apr 30, not May 1
    const at = "2026-11-01T03:00:00Z";
    const inside = monthsBefore("2026-10-31", GUARANTEE.baselineMonths);
    sendReport(at, 1200, dayBefore(inside));
    expect(live()).toBe("");
    sendReport(at, 1210, inside);
    expect(live()).toMatch(/^1210 report /);
  });

  it("an SAT dated after the day the report was sent waits for an admin", () => {
    sendReport("2026-11-01", 1200, "2026-11-02");
    expect(live()).toBe("");
    sendReport("2026-11-01", 1210, "2026-11-01");
    expect(live()).toMatch(/^1210 report /);
  });

  it("a report with no readable test date waits for an admin", () => {
    const report = sendReport("2026-11-01", 1200, null);
    expect(live()).toBe("");
    expect(review(report, "real")).toMatchObject({ start: "set", score: 1200 });
  });

  it("Free placement, then a report through an unlinked seat, then the seat is linked: one start", () => {
    finishPlacement("2026-11-01", { total: 1100 });
    run(`insert into seat_reservations values ('${SEAT}', null, 'paid')`);
    sendReport("2026-11-05", 1240, "2026-10-04", { seat: SEAT });
    // two people as far as the database knows, until the seat is linked
    expect(Number(run(`select count(*) from guarantee_starts where voided_at is null`))).toBe(2);
    run(
      `update seat_reservations set clerk_user_id = '${KID}', status = 'placed' where id = '${SEAT}'`
    );
    expect(live()).toBe("1100 placement 2026-11-01");
    expect(
      run(`select actor || ': ' || reason from guarantee_start_events where action = 'void'`)
    ).toBe("system: The seat was linked to the student's account. The earlier start stays.");
    // a void of the one shown never makes another appear
    run(
      `select void_guarantee_start('${startId()}', 'Checking the placement exam.', 'a', null, null, null)`
    );
    expect(live()).toBe("");
  });

  it("a seat that leaves paid still keeps the student to one start", () => {
    run(`insert into seat_reservations values ('${SEAT}', '${KID}', 'paid')`);
    sendReport("2026-11-01", 1240, "2026-10-04", { seat: SEAT });
    run(`update seat_reservations set status = 'refunded' where id = '${SEAT}'`);
    finishPlacement("2026-11-03", { total: 1150 });
    expect(live()).toBe("1240 report 2026-11-01");
  });

  it("finishing the same sitting twice saves once", () => {
    const id = finishPlacement("2026-11-01", { total: 1150 });
    expect(
      run(`select complete_exam_sitting('${id}', '{"total":1300}', 10, '2026-11-02T15:00:00Z')`)
    ).toBe("f");
    expect(live()).toBe("1150 placement 2026-11-01");
  });

  it("a failed start save never loses the exam result or the report check; the sweep saves it", () => {
    breakStartSaves();
    let sitting = "";
    let report = "";
    try {
      sitting = finishPlacement("2026-11-01", { total: 1150 });
      report = sendReport("2026-11-02", 1200, "2026-10-04", { kid: "user_invented_two" });
      expect(run(`select result ->> 'total' from exam_sittings where id = '${sitting}'`)).toBe(
        "1150"
      );
      expect(run(`select read_total from score_reports where id = '${report}'`)).toBe("1200");
      expect(live()).toBe("");
    } finally {
      run(migration()); // restores the function; the migration's own sweep runs here too
    }
    expect(live()).toBe("1150 placement 2026-11-01");
    expect(live("user_invented_two")).toBe("1200 report 2026-11-02");
  });

  it("the sweep saves the starts events missed, earliest first, a placement exam first at a tie", () => {
    run(
      `insert into exam_sittings (student_id, form, completed_at, result)
         values ('${KID}', 99, '2026-11-01T15:00:00Z', '{"total":1150}');
       insert into score_reports (student_clerk_id, kind, created_at, read_total, read_test_date)
         values ('${KID}', 'before', '2026-11-01T15:00:00Z', 1200, '2026-10-04'),
                ('user_invented_two', 'before', '2026-11-02T15:00:00Z', 1300, '2026-10-04')`
    );
    expect(Number(run(`select guarantee_sweep()`))).toBe(2);
    expect(live()).toBe("1150 placement 2026-11-01");
    const n = events();
    expect(Number(run(`select guarantee_sweep()`))).toBe(0);
    expect(events()).toBe(n);
  });

  it("two connections saving for one student at the same moment save one start", async () => {
    run(`insert into seat_reservations values ('${SEAT}', '${KID}', 'paid')`);
    const hold = (call: string) => `begin; select ${call}; select pg_sleep(0.6); commit;`;
    await Promise.all([
      runAsync(
        hold(
          `set_guarantee_start('${KID}', null, 1150, 'placement', gen_random_uuid(), now(), 'one')`
        )
      ),
      runAsync(
        hold(
          `set_guarantee_start(null, '${SEAT}', 1240, 'report', gen_random_uuid(), now(), 'two')`
        )
      ),
    ]);
    expect(Number(run(`select count(*) from guarantee_starts where voided_at is null`))).toBe(1);
    expect(events()).toBe(1);
  });

  it("a save racing a void waits for it, and then saves nothing", async () => {
    sendReport("2026-11-01", 1200, "2026-10-04");
    const start = startId();
    const report = run(
      `insert into score_reports (student_clerk_id, kind, created_at)
       values ('${KID}', 'before', '2026-11-02T15:00:00Z') returning id`
    );
    const voiding = runAsync(
      `begin; select void_guarantee_start('${start}', 'Voided while a report arrives.', 'a', null, null, null);
       select pg_sleep(0.8); commit;`
    );
    await wait(250);
    const saving = runAsync(
      `select 1 from save_report_check('${report}', 1300, null, null, '2026-10-04', null,
         'looks-real', '[]', null, null)`
    );
    await Promise.all([voiding, saving]);
    expect(live()).toBe("");
    expect(run(`select read_total from score_reports where id = '${report}'`)).toBe("1300");
  });

  it("no one but the service role may call any of the functions", () => {
    const grants = run(
      `select string_agg(distinct routine_name || ':' || grantee, ',')
         from information_schema.routine_privileges
        where routine_name like any (array['guarantee_%', 'set_guarantee_start', 'save_report_check',
                'complete_exam_sitting', 'review_report', 'admin_set_guarantee_start',
                'void_guarantee_start', 'report_starts_on_send'])
          and grantee in ('anon', 'authenticated', 'PUBLIC')`
    );
    expect(grants).toBe("");
  });

  it("High 1: a number the student types after an admin's real is never saved by the sweep", () => {
    onPlan();
    const report = sendReport("2026-11-01", null, null);
    expect(review(report, "real", null)).toEqual({ ok: true, start: "none", why: "no_total" });
    run(
      `update score_reports set student_total = 1450, corrected_at = now() where id = '${report}'`
    );
    expect(Number(run(`select guarantee_sweep()`))).toBe(0);
    expect(live()).toBe("");
    // the admin is told, lastingly, that a start is needed
    expect(needs()).toBe(`${KID}:real`);
    // the admin acts on that exact number, or is told it changed
    expect(() =>
      adminSet({ kid: KID }, "report", report, 1400, "Checked against the College Board.")
    ).toThrow(/numbers changed/);
    adminSet({ kid: KID }, "report", report, 1450, "Checked against the College Board.");
    expect(live()).toMatch(/^1450 report /);
    expect(needs()).toBe("");
  });

  it("real on numbers that changed under the admin saves nothing and says so", () => {
    const report = sendReport("2026-11-01", 1200, "2025-01-04"); // too old: waits for an admin
    run(
      `update score_reports set student_total = 1000, corrected_at = now() where id = '${report}'`
    );
    expect(review(report, "real", 1200)).toEqual({ ok: false, why: "changed" });
    expect(run(`select coalesce(review_verdict, 'none') from score_reports`)).toBe("none");
    expect(live()).toBe("");
    expect(review(report, "real", 1000)).toEqual({ ok: true, start: "set", score: 1000 });
  });

  it("Set start works for a student who exists only as a seat", () => {
    run(`insert into seat_reservations values ('${SEAT}', null, 'paid')`);
    const seatReport = sendReport("2026-11-01", 1240, "2026-10-04", { seat: SEAT });
    const start = run(`select id from guarantee_starts where reservation_id = '${SEAT}'`);
    run(
      `select void_guarantee_start('${start}', 'The report was the wrong student.', 'a', null, null, null)`
    );
    expect(needs()).toBe(`${SEAT}:voided`);
    adminSet({ seat: SEAT }, "report", seatReport, 1240, "Checked again with the parent.");
    expect(
      run(
        `select score from guarantee_starts where reservation_id = '${SEAT}' and voided_at is null`
      )
    ).toBe("1240");
  });
});
