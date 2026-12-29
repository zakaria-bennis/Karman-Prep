// Migration 20261229090000_move_own_sessions.sql on a real Postgres: sessions move together or not at all, also
// from two tabs at once. In a throwaway database, dropped afterwards. Either:
//   PG_DOCKER_CONTAINER=supabase_db_karman-local npx vitest run own-session-move.pg
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run own-session-move.pg
// Invented people.
import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";

const container = process.env.PG_DOCKER_CONTAINER;
const target = process.env.CATALOG_POOL_PG ?? (container ? "-U postgres" : undefined);
if (!container) noteSkippedPg("own-session-move.pg.test.ts");

const DATABASE = `own_session_move_test_${process.pid}`;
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
const [TUTOR, LEO, MIA] = [id(1), id(2), id(3)];
/** So many days from today, at 6 PM UTC unless said. */
const day = (n: number, hour = 18) =>
  new Date(Math.floor(Date.now() / 86_400_000 + n) * 86_400_000 + hour * 3_600_000).toISOString();
const add = (n: number, at: string, student = LEO) =>
  run(`insert into tutor_own_sessions (id, tutor_user_id, student_user_id, starts_at, minutes)
       values ('${id(n)}', '${TUTOR}', '${student}', '${at}', 60)`);
const list = (all: string[]) => `array[${all.map((x) => `'${x}'`).join(",")}]`;
const move = (ns: number[], from: string[], to: string[], tutor = TUTOR) =>
  `select move_own_sessions('${tutor}', '${LEO}', ${list(ns.map(id))}::uuid[],
     ${list(from)}::timestamptz[], ${list(to)}::timestamptz[])`;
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
         insert into users values ('${TUTOR}'), ('${LEO}'), ('${MIA}');
         ${migration("20261222209300_tutor_own_sessions.sql")}
         ${migration("20261229090000_move_own_sessions.sql")}`);
  });
  afterAll(() => {
    psql("postgres", `drop database if exists ${DATABASE} with (force)`);
  });
  beforeEach(() => {
    run("delete from tutor_own_sessions");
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

  it("moves none when one of them would meet another with that student", () => {
    add(14, day(15, 19));
    // the second would run into it by half an hour
    const to = [day(8, 18.5), day(15, 18.5), day(22, 18.5)];
    expect(run(move([11, 12, 13], was, to))).toBe("clash");
    expect(starts().slice(0, 3)).toEqual(was);
    // right after it, and at another student's time, are fine
    add(15, day(8, 20), MIA);
    expect(run(move([11], [was[0]], [day(8, 20)]))).toBe("moved");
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

  it("is the server's alone", () => {
    expect(
      run(
        `select has_function_privilege('authenticated', p.oid, 'execute') from pg_proc p where proname = 'move_own_sessions'`
      )
    ).toBe("f");
  });
});
