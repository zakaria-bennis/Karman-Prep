// Migration 20261222208000_live_event_seat.sql on a real Postgres: a workshop's last seat goes to one
// student however many save at once (reliability A11). The tables come from the real migration. In a
// throwaway database, dropped afterwards. Either:
//   PG_DOCKER_CONTAINER=supabase_db_karman-local npx vitest run live-event-seat.pg
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run live-event-seat.pg
// Invented students and events.
import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";

const container = process.env.PG_DOCKER_CONTAINER;
const target = process.env.CATALOG_POOL_PG ?? (container ? "-U postgres" : undefined);
if (!container) noteSkippedPg("live-event-seat.pg.test.ts");

const MIGRATIONS = path.resolve(__dirname, "../../../../supabase/migrations");
const DATABASE = `live_event_seat_test_${process.pid}`;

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

/** The real tables, as the calendar's migration creates them. */
function tables() {
  const sql = readFileSync(
    path.join(MIGRATIONS, "20261108083000_student_portal_live_events.sql"),
    "utf8"
  );
  return ["live_events", "live_event_rsvps"].map(
    (t) =>
      sql.match(new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${t} \\([\\s\\S]*?\\n\\);`))![0]
  );
}

const EVENT = "00000000-0000-4000-8000-00000000e001";
const user = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const save = (n: number) => `select live_event_save_spot('${EVENT}', '${user(n)}')`;
const taken = () => Number(run("select count(*) from live_event_rsvps"));

describe.skipIf(!target)("a workshop's last seat", () => {
  beforeAll(() => {
    psql("postgres", `create database ${DATABASE}`);
    run(`create table public.users (id uuid primary key);
         insert into users select ('00000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid
           from generate_series(1, 12) n;
         ${tables().join("\n")}
         ${readFileSync(path.join(MIGRATIONS, "20261222208000_live_event_seat.sql"), "utf8")}`);
  });
  afterAll(() => {
    psql("postgres", `drop database if exists ${DATABASE} with (force)`);
  });
  beforeEach(() => {
    run(`delete from live_events;
         insert into live_events (id, kind, title, starts_at, ends_at, capacity)
           values ('${EVENT}', 'workshop', 'Invented workshop', now() + interval '1 day',
                   now() + interval '25 hours', 1)`);
  });

  it("goes to one of two students saving at the same moment", async () => {
    // the first holds its transaction open while the second asks
    const first = runAsync(`begin; ${save(1)}; select pg_sleep(0.6); commit;`);
    await new Promise((go) => setTimeout(go, 200));
    const [a, b] = await Promise.all([first, runAsync(save(2))]);
    expect(a).toContain("saved");
    expect(b).toBe("full");
    expect(taken()).toBe(1);
  });

  it("never passes the limit with ten saving at once", async () => {
    run("update live_events set capacity = 3");
    const all = await Promise.all(Array.from({ length: 10 }, (_, i) => runAsync(save(i + 1))));
    expect(all.filter((r) => r === "saved")).toHaveLength(3);
    expect(all.filter((r) => r === "full")).toHaveLength(7);
    expect(taken()).toBe(3);
  });

  it("saving again keeps the seat, on a full event too", () => {
    expect(run(save(1))).toBe("saved");
    expect(run(save(1))).toBe("saved");
    expect(taken()).toBe(1);
  });

  it("no limit: everyone gets in; ended, called off or unknown: nobody", () => {
    run("update live_events set capacity = null");
    expect(run(save(1))).toBe("saved");
    expect(run(save(2))).toBe("saved");
    run("update live_events set cancelled_at = now()");
    expect(run(save(3))).toBe("closed");
    run(
      "update live_events set cancelled_at = null, starts_at = now() - interval '2 hours', ends_at = now() - interval '1 hour'"
    );
    expect(run(save(3))).toBe("closed");
    run("delete from live_events");
    expect(run(save(3))).toBe("missing");
    expect(taken()).toBe(0);
  });
});
