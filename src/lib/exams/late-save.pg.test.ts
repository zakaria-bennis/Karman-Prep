// Migration 20261209140000_exam_answers_late_save.sql on a real Postgres: an exam save checks the
// module is open in the same statement as its write, and never changes a graded answer (reliability
// sweep A5). The exam tables and the function come from the real migration files. In a throwaway
// database, dropped afterwards. Either:
//   PG_DOCKER_CONTAINER=supabase_db_karman-local npx vitest run late-save.pg   (no psql needed)
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run late-save.pg
// Invented students, sittings and question ids.
import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { GRACE_SECONDS } from "./plan";
import { noteSkippedPg } from "@/test/pg/skipped-note";

const container = process.env.PG_DOCKER_CONTAINER;
const target = process.env.CATALOG_POOL_PG ?? (container ? "-U postgres" : undefined);
if (!container) noteSkippedPg("late-save.pg.test.ts");

const ROOT = path.resolve(__dirname, "../../..");
const DATABASE = `exam_late_save_test_${process.pid}`;

function command(database: string): [string, string[]] {
  const args = [
    ...target!.split(/\s+/).filter(Boolean),
    ...["-d", database, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"],
  ];
  return container ? ["docker", ["exec", "-i", container, "psql", ...args]] : ["psql", args];
}
function psql(database: string, sql: string) {
  const [cmd, args] = command(database);
  const out = spawnSync(cmd, args, { input: sql, encoding: "utf8" });
  if (out.status !== 0) throw new Error(out.stderr || `psql failed (${out.status})`);
  return out.stdout.trim();
}
const run = (sql: string) => psql(DATABASE, sql);
/** A second connection, at the same time as others. */
function runAsync(sql: string): Promise<string> {
  const [cmd, args] = command(DATABASE);
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => (code === 0 ? resolve(out.trim()) : reject(new Error(err))));
    p.stdin.end(sql);
  });
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const MIGRATIONS = path.join(ROOT, "supabase/migrations");
/** The real exam tables, as the exams migration creates them (20261122030000_exams.sql). */
function examTables() {
  const sql = readFileSync(path.join(MIGRATIONS, "20261122030000_exams.sql"), "utf8");
  return ["exam_forms", "exam_sittings", "exam_responses"].map((table) => {
    const found = sql.match(
      new RegExp(`create table if not exists public\\.${table} \\([\\s\\S]*?\\n\\);`)
    );
    if (!found) throw new Error(`${table} not found in the exams migration`);
    return found[0];
  });
}
const SCHEMA = () => `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
-- the question bank is not under test: only the key the answers refer to
create table public.quiz_questions (id uuid primary key);
${examTables().join("\n")}
`;

const KID = "user_invented_kid";
const OTHER = "user_invented_other";
const SITTING = "00000000-0000-4000-8000-00000000e001";
const Q1 = "00000000-0000-4000-8000-0000000000a1";
const Q2 = "00000000-0000-4000-8000-0000000000a2";
const STRAY = "00000000-0000-4000-8000-0000000000ff";
const STARTED = "2026-12-12T15:00:00Z";
const DURING = "2026-12-12T15:10:00Z"; // the module runs 32 minutes

const plan = (ended: string | null) =>
  JSON.stringify({
    version: 1,
    rev: 0,
    modules: [
      {
        key: "rw1",
        kind: "module1",
        questionIds: [Q1, Q2],
        trialIds: [],
        seconds: 1920,
        startedAt: STARTED,
        endedAt: ended,
      },
    ],
  });

const row = (q: string, answer: string, position = q === Q1 ? 0 : 1) => ({
  position,
  question_id: q,
  answer,
  trial: false,
  seconds: 30,
  changes: 1,
  flagged: false,
});
const saveSql = (rows: object[], at = DURING, student = KID) =>
  `select save_exam_answers('${student}', '${SITTING}', 'rw1', '${JSON.stringify(rows)}'::jsonb,
                            '${at}'::timestamptz, ${GRACE_SECONDS})`;
const save = (rows: object[], at?: string, student?: string) =>
  JSON.parse(run(saveSql(rows, at, student))) as { state: string; saved: number };
/** The submit's grading write, as gradeModule sends it: every row of the module, graded. */
const gradeSql = (answers: Record<string, string | null>) =>
  `insert into exam_responses (sitting_id, module, position, question_id, answer, is_correct)
   values ${Object.entries(answers)
     .map(
       ([q, a], i) => `('${SITTING}', 'rw1', ${i}, '${q}', ${a ? `'${a}'` : "null"}, ${a === "A"})`
     )
     .join(", ")}
   on conflict (sitting_id, question_id) do update
     set answer = excluded.answer, is_correct = excluded.is_correct;`;
const rows = () =>
  run(
    `select string_agg(question_id::text || '=' || coalesce(answer, '-') || '/' ||
                       coalesce(is_correct::text, 'ungraded'), ' ' order by position)
       from exam_responses`
  );

describe.skipIf(!target)("an exam save never changes a graded answer", () => {
  beforeAll(() => {
    psql("postgres", `create database ${DATABASE};`);
    run(SCHEMA());
    run(`insert into exam_forms (form, level, seed) values (3, 'standard', 'invented');
         insert into quiz_questions (id) values ('${Q1}'), ('${Q2}'), ('${STRAY}');`);
    for (const file of [
      "20261209140000_exam_answers_late_save.sql",
      "20261222120000_exam_answer_path.sql",
      "20261222208100_exam_answer_time.sql",
    ])
      run(readFileSync(path.join(MIGRATIONS, file), "utf8"));
  });
  afterAll(() => {
    psql("postgres", `drop database if exists ${DATABASE} with (force);`);
  });
  beforeEach(() => {
    run(`truncate exam_responses, exam_sittings;
         insert into exam_sittings (id, student_id, form, time_zone, opened_by, plan)
           values ('${SITTING}', '${KID}', 3, 'America/Chicago', 'window', '${plan(null)}');`);
  });

  it("inserts a question's first save", () => {
    expect(save([row(Q1, "B")])).toEqual({ state: "saved", saved: 1 });
    expect(rows()).toBe(`${Q1}=B/ungraded`);
  });

  it("updates an answer saved earlier, before grading", () => {
    save([row(Q1, "B")]);
    expect(save([row(Q1, "A"), row(Q2, "C")])).toEqual({ state: "saved", saved: 2 });
    expect(rows()).toBe(`${Q1}=A/ungraded ${Q2}=C/ungraded`);
  });

  it("leaves graded answers alone when a stale save lands after grading, the plan not yet closed", () => {
    save([row(Q1, "A")]);
    run(gradeSql({ [Q1]: "A", [Q2]: null }));
    // the stalled save: older answers, the module still open in the plan
    expect(save([row(Q1, "B"), row(Q2, "D")])).toEqual({ state: "saved", saved: 0 });
    expect(rows()).toBe(`${Q1}=A/true ${Q2}=-/false`);
  });

  it("refuses a save once the plan has closed the module, and writes nothing", () => {
    run(`update exam_sittings set plan = '${plan("2026-12-12T15:20:00Z")}'`);
    expect(save([row(Q1, "B")])).toEqual({ state: "late", saved: 0 });
    expect(rows()).toBe("");
  });

  it("refuses a save past the module's time and grace", () => {
    const after = new Date(Date.parse(STARTED) + (1920 + GRACE_SECONDS + 1) * 1000).toISOString();
    const within = new Date(Date.parse(STARTED) + (1920 + GRACE_SECONDS - 1) * 1000).toISOString();
    expect(save([row(Q1, "B")], after)).toEqual({ state: "late", saved: 0 });
    expect(save([row(Q1, "B")], within)).toEqual({ state: "saved", saved: 1 });
  });

  it("refuses a save once the sitting is finished", () => {
    run(`update exam_sittings set completed_at = '${DURING}'`);
    expect(save([row(Q1, "B")])).toEqual({ state: "late", saved: 0 });
  });

  it("refuses a save for another student's sitting", () => {
    expect(save([row(Q1, "B")], DURING, OTHER)).toEqual({ state: "missing", saved: 0 });
    expect(rows()).toBe("");
  });

  it("writes no question that is not in the module", () => {
    expect(save([row(STRAY, "B", 5), row(Q1, "C")])).toEqual({ state: "saved", saved: 1 });
    expect(rows()).toBe(`${Q1}=C/ungraded`);
  });

  it("waits for a grading write in progress, then leaves its answers alone", async () => {
    save([row(Q1, "A")]);
    // the grading transaction holds the rows; the save starts while it is open
    const grading = runAsync(
      `begin; ${gradeSql({ [Q1]: "A", [Q2]: null })} select pg_sleep(1.5); commit;`
    );
    await wait(400);
    const late = runAsync(saveSql([row(Q1, "B"), row(Q2, "D")]));
    await grading;
    expect(JSON.parse(await late)).toEqual({ state: "saved", saved: 0 });
    expect(rows()).toBe(`${Q1}=A/true ${Q2}=-/false`);
  });

  it("keeps how a question was answered, and a save without it wipes nothing", () => {
    const kept = () => run(`select coalesce(path::text, '-') from exam_responses`);
    save([row(Q1, "B")]);
    expect(kept()).toBe("-");
    const way = { firstMs: 900, picks: [{ choice: "B", at: 900 }], crossed: [] };
    save([{ ...row(Q1, "B"), path: way }]);
    expect(JSON.parse(kept())).toEqual(way);
    save([row(Q1, "A")]);
    run(gradeSql({ [Q1]: "A", [Q2]: null }));
    expect(JSON.parse(run(`select path from exam_responses where question_id = '${Q1}'`))).toEqual(
      way
    );
  });

  describe("two devices (reliability A9)", () => {
    const at = (minute: number) => `2026-12-12T15:0${minute}:00Z`;
    const given = (answer: string | null, minute: number | null, changes = 1) => ({
      ...row(Q1, answer as string),
      changes,
      answered_at: minute === null ? null : at(minute),
    });
    const kept = () => run(`select coalesce(answer, '-') || ' ' || changes from exam_responses`);

    it("an older answer sent after a newer one changes nothing", () => {
      save([given("A", 1)]);
      save([given("B", 5, 2)]);
      // the first tab, still holding A, saves everything it has
      expect(save([given("A", 1)])).toEqual({ state: "saved", saved: 1 });
      expect(kept()).toBe("B 2");
      // a device that never answered it sends it empty
      save([given(null, null, 0)]);
      expect(kept()).toBe("B 2");
    });

    it("a newer answer always lands, a cleared one too", () => {
      save([given("A", 1)]);
      save([given("B", 5)]);
      expect(kept()).toBe("B 1");
      save([given(null, 6, 2)]);
      expect(kept()).toBe("- 2");
    });

    it("a clock ahead of the server's counts as now, so it never locks later answers out", () => {
      save([{ ...given("A", 1), answered_at: "2026-12-12T18:00:00Z" }]);
      save([given("B", 5)], "2026-12-12T15:20:00Z");
      expect(kept()).toBe("A 1");
      save([{ ...given("C", 1), answered_at: "2026-12-12T15:21:00Z" }], "2026-12-12T15:21:00Z");
      expect(kept()).toBe("C 1");
    });

    it("a save from before this change writes as it did, and time worked only grows", () => {
      save([given("A", 5)]);
      save([{ ...row(Q1, "B"), seconds: 12 }], "2026-12-12T15:20:00Z");
      expect(kept()).toBe("B 1");
      expect(run("select seconds from exam_responses")).toBe("30");
    });
  });

  it("is for the service role only", () => {
    const can = (role: string) =>
      run(
        `select has_function_privilege('${role}',
           'public.save_exam_answers(text, uuid, text, jsonb, timestamptz, integer)', 'execute')`
      );
    expect(can("service_role")).toBe("t");
    expect(can("anon")).toBe("f");
    expect(can("authenticated")).toBe("f");
  });
});
