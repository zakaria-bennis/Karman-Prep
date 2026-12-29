// Migration 20261229090000_own_session_times.sql on a real Postgres: no two of a tutor's sessions share a minute,
// added or moved, and a row of weeks goes together or not at all, also from two tabs at once. In a throwaway database, dropped afterwards. Either:
//   PG_DOCKER_CONTAINER=supabase_db_karman-local npx vitest run own-session-times.pg
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run own-session-times.pg
// Invented people.
import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";

const container = process.env.PG_DOCKER_CONTAINER;
const target = process.env.CATALOG_POOL_PG ?? (container ? "-U postgres" : undefined);
if (!container) noteSkippedPg("own-session-times.pg.test.ts");

const DATABASE = `own_session_times_test_${process.pid}`;
const migration = (name: string) =>
  readFileSync(path.resolve(__dirname, "../../../supabase/migrations", name), "utf8");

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
/** Another connection, at the same time as others. */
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

const id = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const [TUTOR, LEO, MIA, SAM, CODE] = [id(1), id(2), id(3), id(4), id(5)];
/** So many days from today, at 6 PM UTC unless said. */
const day = (n: number, hour = 18) =>
  new Date(Math.floor(Date.now() / 86_400_000 + n) * 86_400_000 + hour * 3_600_000).toISOString();
const add = (n: number, at: string, student = LEO) =>
  run(`insert into tutor_own_sessions (id, tutor_user_id, student_user_id, starts_at, minutes)
       values ('${id(n)}', '${TUTOR}', '${student}', '${at}', 60)`);
const list = (all: string[]) => `array[${all.map((x) => `'${x}'`).join(",")}]`;
const move = (ns: number[], from: string[], to: string[], tutor = TUTOR) =>
  `select r->>'done' from move_own_sessions('${tutor}', '${LEO}', ${list(ns.map(id))}::uuid[],
     ${list(from)}::timestamptz[], ${list(to)}::timestamptz[]) r`;
const adds = (to: string[], student = LEO, minutes = 60) =>
  `select r->>'done' from add_own_sessions('${TUTOR}', '${student}', ${list(to)}::timestamptz[], ${minutes}) r`;
/** What these times run into: the time asked for, and whose the other one is. */
const clash = (to: string[], except: number[] = [], minutes = 60) =>
  run(`select (extract(epoch from (r->>'on')::timestamptz) * 1000)::bigint || ' ' || coalesce(r->>'student', 'class')
       from own_session_clash('${TUTOR}', ${list(to)}::timestamptz[],
         array_fill(${minutes}, array[${to.length}]), ${list(except.map(id))}::uuid[]) r where r is not null`);
const hits = (at: string, student: string) => `${Date.parse(at)} ${student}`;
const count = () => Number(run("select count(*) from tutor_own_sessions"));
const starts = () =>
  run(
    `select extract(epoch from starts_at)::bigint from tutor_own_sessions
     where canceled_at is null and student_user_id = '${LEO}' order by id`
  )
    .split("\n")
    .map((s) => new Date(Number(s) * 1000).toISOString());

describe.skipIf(!target)("moving own sessions", () => {
  beforeAll(() => {
    psql("postgres", `create database ${DATABASE}`);
    run(`create table public.users (id uuid primary key);
         insert into users values ('${TUTOR}'), ('${LEO}'), ('${MIA}'), ('${SAM}');
         create table tutor_affiliates (id uuid primary key, tutor_user_id uuid not null);
         create table tutor_affiliate_redemptions (
           affiliate_id uuid not null, student_user_id uuid not null, removed_at timestamptz);
         create table bookings (tutor_id uuid, student_id uuid, cohort_id uuid,
           scheduled_start timestamptz, scheduled_end timestamptz, status text default 'scheduled');
         create table sessions (tutor_id uuid, cohort_id uuid,
           scheduled_start timestamptz, scheduled_end timestamptz, status text default 'scheduled');
         insert into tutor_affiliates values ('${CODE}', '${TUTOR}');
         ${migration("20261222209300_tutor_own_sessions.sql")}
         ${migration("20261229090000_own_session_times.sql")}`);
  });
  afterAll(() => {
    psql("postgres", `drop database if exists ${DATABASE} with (force)`);
  });
  beforeEach(() => {
    run(`delete from tutor_own_sessions; delete from bookings; delete from sessions;
         delete from tutor_affiliate_redemptions;
         insert into tutor_affiliate_redemptions values ('${CODE}', '${LEO}'), ('${CODE}', '${MIA}')`);
    add(11, day(7));
    add(12, day(14));
    add(13, day(21));
  });
  const was = [day(7), day(14), day(21)];

  it("moves a weekly row onto its own old times, later and earlier", () => {
    const later = [day(14), day(21), day(28)];
    expect(run(move([11, 12, 13], was, later))).toBe("moved");
    expect(starts()).toEqual(later);
    expect(run(move([11, 12, 13], later, was))).toBe("moved");
    expect(starts()).toEqual(was);
  });

  it("moves none when one week shares a minute with any student's session, and says which", () => {
    add(14, day(15, 19), MIA);
    // the second week would run into hers by half an hour
    const to = [day(8, 18.5), day(15, 18.5), day(22, 18.5)];
    expect(clash(to, [11, 12, 13])).toBe(hits(day(15, 18.5), MIA));
    expect(run(move([11, 12, 13], was, to))).toBe("clash");
    expect(starts()).toEqual(was);
    // the same week alone, right before hers or right after it, is fine
    expect(run(move([12], [was[1]], [day(15, 18)]))).toBe("moved");
    expect(run(move([12], [day(15, 18)], [day(15, 20)]))).toBe("moved");
  });

  it("refuses the same start, one inside another, and one round another", () => {
    add(14, day(8), MIA);
    for (const [at, minutes] of [
      [day(8), 60],
      [day(8, 18.25), 15],
      [day(8, 17.5), 120],
      [day(8, 18.98), 30],
    ] as const) {
      expect(clash([at], [], minutes)).toBe(hits(at, MIA));
      expect(run(adds([at], LEO, minutes))).toBe("clash");
    }
    expect(clash([day(8, 17)])).toBe("");
    expect(clash([day(8, 19)])).toBe("");
  });

  it("sees past midnight", () => {
    add(14, day(8, 23.5), MIA);
    expect(run(adds([day(9, 0.25)]))).toBe("clash");
    expect(run(adds([day(9, 0.5)]))).toBe("added");
  });

  it("adds every week or none", () => {
    add(14, day(24, 10), MIA);
    expect(run(adds([day(10, 10), day(17, 10), day(24, 10)]))).toBe("clash");
    expect(count()).toBe(4);
    expect(run(adds([day(10, 11), day(17, 11), day(24, 11)]))).toBe("added");
    expect(count()).toBe(7);
  });

  it("holds through the night the clocks change, by the time itself", () => {
    // 1:30 AM comes twice on November 7, 2027 in New York: 5:30 and 6:30 UTC are two times
    add(14, "2027-11-07T05:30:00Z", MIA);
    expect(run(adds(["2027-11-07T06:30:00Z"]))).toBe("added");
    expect(run(adds(["2027-11-07T06:00:00Z"]))).toBe("clash");
  });

  it("counts Karman's bookings and classes, and nothing canceled or of another tutor", () => {
    const at = (n: number) => `'${day(n)}', '${day(n, 19)}'`;
    run(`insert into bookings values
           ('${TUTOR}', '${SAM}', null, ${at(30)}, 'scheduled'),
           ('${TUTOR}', '${SAM}', null, ${at(31)}, 'cancelled'),
           ('${LEO}', '${SAM}', null, ${at(32)}, 'scheduled');
         insert into sessions values
           ('${TUTOR}', '${CODE}', ${at(33)}, 'scheduled'),
           ('${TUTOR}', '${CODE}', ${at(34)}, 'cancelled')`);
    add(14, day(35), MIA);
    run(`update tutor_own_sessions set canceled_at = now() where id = '${id(14)}'`);
    expect(clash([day(30)])).toBe(hits(day(30), SAM));
    expect(clash([day(33)])).toBe(hits(day(33), "class"));
    expect(clash([day(31), day(32), day(34), day(35)])).toBe("");
  });

  it("is not stopped by a session nobody can see: its student left the code", () => {
    add(14, day(8), MIA);
    run(
      `update tutor_affiliate_redemptions set removed_at = now() where student_user_id = '${MIA}'`
    );
    expect(run(adds([day(8)]))).toBe("added");
  });

  it("lets two that overlapped before the rule move apart", () => {
    add(14, was[0], MIA);
    expect(run(move([11], [was[0]], [day(7, 18.5)]))).toBe("clash");
    expect(run(move([11], [was[0]], [day(7, 19)]))).toBe("moved");
  });

  it("moves none when one was canceled, moved, held or reported on, or is another tutor's", () => {
    const to = [day(8), day(15), day(22)];
    const refused = () => {
      expect(run(move([11, 12, 13], was, to))).toBe("changed");
    };
    run(`update tutor_own_sessions set canceled_at = now() where id = '${id(12)}'`);
    refused();
    run(
      `update tutor_own_sessions set canceled_at = null, status_sent_at = now() where id = '${id(12)}'`
    );
    refused();
    run(
      `update tutor_own_sessions set status_sent_at = null, starts_at = '${day(16)}' where id = '${id(12)}'`
    );
    refused();
    expect(starts()).toEqual([was[0], day(16), was[2]]);
    run(
      `update tutor_own_sessions set starts_at = now() - interval '1 day' where id = '${id(11)}'`
    );
    expect(run(move([11], [day(-1)], [day(8)]))).toBe("changed");
    expect(run(move([13], [was[2]], [day(22)], MIA))).toBe("changed");
  });

  it("two tabs at once: one moves it, the other is told it changed", async () => {
    const first = runAsync(
      `begin; ${move([11], [was[0]], [day(8)])}; select pg_sleep(0.6); commit;`
    );
    await new Promise((go) => setTimeout(go, 200));
    const [a, b] = await Promise.all([first, runAsync(move([11], [was[0]], [day(9)]))]);
    expect(a).toContain("moved");
    expect(b).toBe("changed");
    expect(starts()[0]).toBe(day(8));
  });

  it("two at once for one time: one wins, whether added or moved", async () => {
    add(14, day(40), MIA);
    for (const [one, two, n] of [
      [adds([day(8)]), adds([day(8, 18.5)], MIA), 8],
      [adds([day(9)]), move([11], [was[0]], [day(9, 18.5)]), 9],
    ] as const) {
      const first = runAsync(`begin; ${one}; select pg_sleep(0.6); commit;`);
      await new Promise((go) => setTimeout(go, 200));
      const [a, b] = await Promise.all([first, runAsync(two)]);
      expect(a).toContain("added");
      expect(b).toBe("clash");
      expect(
        run(`select count(*) from tutor_own_sessions
             where starts_at between '${day(n, 17)}' and '${day(n, 20)}'`)
      ).toBe("1");
    }
  });

  it("is the server's alone", () => {
    expect(
      run(`select count(*), bool_or(has_function_privilege('authenticated', oid, 'execute')
             or has_function_privilege('anon', oid, 'execute'))
           from pg_proc where proname in ('own_session_clash', 'add_own_sessions', 'move_own_sessions')`)
    ).toBe("3|f");
  });
});
