// Migration 20261208230000_guarantee_starts.sql on a real Postgres: the sweep that saves the starts
// events missed, what it lists for an admin, and the admin's typed and checked starts. Run as
// guarantee-starts.pg.test.ts says (npx vitest run guarantee-s). Invented people and ids.
import { describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { pgHarness, pgTarget } from "./guarantee-starts.pg-harness";

if (!process.env.PG_DOCKER_CONTAINER) noteSkippedPg("guarantee-sweep.pg.test.ts");
const {
  setup,
  run,
  migration,
  KID,
  SEAT,
  live,
  startId,
  review,
  onPlan,
  needs,
  sendReport,
  finishPlacement,
  breakStartSaves,
} = pgHarness("sweep");

describe.skipIf(!pgTarget)("the sweep and the admin's starts", () => {
  setup();

  it("one bad row never stops the sweep, and runs stay bounded", () => {
    run(
      `insert into exam_sittings (student_id, form, completed_at, result) values
         ('user_invented_bad', 99, '2026-11-01T15:00:00Z', '{"total":1330}'),
         ('user_invented_two', 99, '2026-11-02T15:00:00Z', '{"total":1200}'),
         ('user_invented_three', 99, '2026-11-03T15:00:00Z', '{"total":1210}');
       create function refuse_1330() returns trigger language plpgsql as $$
         begin if new.score = 1330 then raise exception 'a bad row'; end if; return new; end $$;
       create trigger refuse_1330 before insert on guarantee_starts
         for each row execute function refuse_1330();`
    );
    try {
      expect(Number(run(`select guarantee_sweep(2)`))).toBe(1);
      expect(live("user_invented_two")).toMatch(/^1200 /);
      expect(live("user_invented_three")).toBe("");
      expect(Number(run(`select guarantee_sweep(2)`))).toBe(1);
      expect(live("user_invented_three")).toMatch(/^1210 /);
    } finally {
      run(`drop trigger refuse_1330 on guarantee_starts; drop function refuse_1330()`);
    }
  });

  it("a start still missing after 15 minutes is listed for the admin, only on a guaranteed plan", () => {
    breakStartSaves();
    try {
      finishPlacement("2026-11-01", { total: 1150 });
      finishPlacement("2026-11-01", { total: 1150 }, "user_invented_free");
    } finally {
      // restore the functions without the migration's own sweep run
      run(migration().replace(/do \$sweep\$[\s\S]*?\$sweep\$;/, ""));
    }
    expect(needs()).toBe("");
    onPlan();
    expect(needs()).toBe(`${KID}:missing`);
    run(`select guarantee_sweep()`);
    expect(needs()).toBe("");
  });

  it("void and replace saves nothing when the report's numbers changed under the admin", () => {
    onPlan();
    finishPlacement("2026-11-01", { total: 1100 });
    const report = run(
      `insert into score_reports (student_clerk_id, kind, created_at, read_total)
       values ('${KID}', 'before', '2026-11-02T15:00:00Z', 1200) returning id`
    );
    // the panel offered "Score report 1200"; the student corrects it to 1450
    run(
      `update score_reports set student_total = 1450, corrected_at = now() where id = '${report}'`
    );
    const start = startId();
    expect(() =>
      run(
        `select void_guarantee_start('${start}', 'The placement exam was a mistake.', 'a',
           'report', '${report}', 1200)`
      )
    ).toThrow(/numbers changed/);
    // nothing changed, the void included
    expect(live()).toMatch(/^1100 placement /);
    run(
      `select void_guarantee_start('${start}', 'The placement exam was a mistake.', 'a',
         'report', '${report}', 1450)`
    );
    expect(live()).toMatch(/^1450 report /);
  });

  it("real on an empty shown total is refused once the student typed a number", () => {
    const report = sendReport("2026-11-01", null, null);
    run(
      `update score_reports set student_total = 1450, corrected_at = now() where id = '${report}'`
    );
    expect(review(report, "real", null)).toEqual({ ok: false, why: "changed" });
    expect(live()).toBe("");
  });

  it("a placement total that is not a whole score from 400 to 1600 is shown to the admin, never retried", () => {
    onPlan();
    run(
      `insert into exam_sittings (student_id, form, completed_at, result)
       values ('${KID}', 99, '2026-11-01T15:00:00Z', '{"total":1205.5}'),
              ('user_invented_big', 99, '2026-11-01T15:00:00Z', '{"total":99999999999}')`
    );
    expect(Number(run(`select guarantee_sweep()`))).toBe(0);
    expect(run(`select count(*) from guarantee_missing()`)).toBe("0");
    expect(needs()).toBe(`${KID}:bad_total`);
  });

  it("a grant that has ended no longer puts a student on the admin's list", () => {
    onPlan(KID, "2026-11-01T00:00:00Z");
    run(
      `insert into exam_sittings (student_id, form, completed_at, result)
       values ('${KID}', 99, '2026-11-01T15:00:00Z', '{"total":1205.5}')`
    );
    expect(needs()).toBe("");
    onPlan(KID, "2999-01-01T00:00:00Z");
    expect(needs()).toBe(`${KID}:bad_total`);
  });

  it("a row whose save fails waits 24 hours, so it never holds the sweep's window", () => {
    run(
      `insert into exam_sittings (student_id, form, completed_at, result) values
         ('user_invented_bad', 99, '2026-11-01T15:00:00Z', '{"total":1330}'),
         ('user_invented_two', 99, '2026-11-02T15:00:00Z', '{"total":1200}');
       create function refuse_1330() returns trigger language plpgsql as $$
         begin if new.score = 1330 then raise exception 'a bad row'; end if; return new; end $$;
       create trigger refuse_1330 before insert on guarantee_starts
         for each row execute function refuse_1330();`
    );
    try {
      // a window of one: the bad row comes first, fails, and is recorded
      expect(Number(run(`select guarantee_sweep(1)`))).toBe(0);
      expect(run(`select source || ':' || error from guarantee_sweep_failures`)).toBe(
        "placement:a bad row"
      );
      // the next run leaves it out and saves the next one
      expect(Number(run(`select guarantee_sweep(1)`))).toBe(1);
      expect(live("user_invented_two")).toMatch(/^1200 /);
      // a day later it is tried again
      run(`update guarantee_sweep_failures set at = now() - interval '25 hours'`);
      run(`drop trigger refuse_1330 on guarantee_starts`);
      expect(Number(run(`select guarantee_sweep(1)`))).toBe(1);
      expect(live("user_invented_bad")).toMatch(/^1330 /);
    } finally {
      run(`drop trigger if exists refuse_1330 on guarantee_starts; drop function refuse_1330()`);
    }
  });

  it("an admin who read the report by eye types the score, in steps of 10, with a reason", () => {
    onPlan();
    const report = sendReport("2026-11-01", null, null);
    expect(review(report, "real", null)).toEqual({ ok: true, start: "none", why: "no_total" });
    expect(needs()).toBe(`${KID}:real`);
    const typed = (score: number, reason = "Read the score on the PDF by eye.") =>
      run(
        `select admin_set_guarantee_start('${KID}', null, 'admin', null, ${score},
           '${reason}', 'admin_invented')`
      );
    expect(() => typed(1205)).toThrow(/steps of 10/);
    expect(() => typed(1700)).toThrow(/steps of 10/);
    expect(() => typed(1210, "short")).toThrow(/reason/);
    typed(1210);
    expect(
      run(
        `select score || ' ' || source || ' ' || coalesce(source_id::text, 'none')
           from guarantee_starts where voided_at is null`
      )
    ).toBe("1210 admin none");
    expect(run(`select actor || ' ' || action from guarantee_start_events`)).toBe(
      "admin_invented set"
    );
    expect(needs()).toBe("");
  });

  it("an admin types the score for a student who exists only as a seat", () => {
    run(`insert into seat_reservations values ('${SEAT}', null, 'paid')`);
    run(
      `select admin_set_guarantee_start(null, '${SEAT}', 'admin', null, 1240,
         'Read the score on the PDF by eye.', 'admin_invented')`
    );
    expect(
      run(
        `select score || ' ' || source from guarantee_starts
          where reservation_id = '${SEAT}' and voided_at is null`
      )
    ).toBe("1240 admin");
    // only the admin's function saves a typed score: the saver refuses one on any other path
    expect(() =>
      run(`select set_guarantee_start('${KID}', null, 1250, 'admin', null, now(), 'sweep')`)
    ).toThrow(/steps of 10/);
  });

  it("a failure that cannot be recorded still never stops the sweep", () => {
    run(
      `insert into exam_sittings (student_id, form, completed_at, result) values
         ('user_invented_bad', 99, '2026-11-01T15:00:00Z', '{"total":1330}'),
         ('user_invented_two', 99, '2026-11-02T15:00:00Z', '{"total":1200}');
       create function refuse_1330() returns trigger language plpgsql as $$
         begin if new.score = 1330 then raise exception 'a bad row'; end if; return new; end $$;
       create trigger refuse_1330 before insert on guarantee_starts
         for each row execute function refuse_1330();
       create function refuse_record() returns trigger language plpgsql as $$
         begin raise exception 'cannot record'; end $$;
       create trigger refuse_record before insert on guarantee_sweep_failures
         for each row execute function refuse_record();`
    );
    try {
      expect(Number(run(`select guarantee_sweep()`))).toBe(1);
      expect(live("user_invented_two")).toMatch(/^1200 /);
    } finally {
      run(
        `drop trigger if exists refuse_1330 on guarantee_starts; drop function refuse_1330();
         drop trigger if exists refuse_record on guarantee_sweep_failures; drop function refuse_record();`
      );
    }
  });
});
