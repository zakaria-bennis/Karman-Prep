// Migration 20261229100000_tutor_calendars.sql on a real Postgres: a change makes the tutor's calendar due in the
// same moment, one run at a time, and a change during a run is not lost. In a throwaway database, dropped
// afterwards. Either:
//   PG_DOCKER_CONTAINER=supabase_db_karman-local npx vitest run tutor-calendars.pg
//   CATALOG_POOL_PG="-h 127.0.0.1 -p 54322 -U postgres" npx vitest run tutor-calendars.pg
// Invented people.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { noteSkippedPg } from "@/test/pg/skipped-note";

const container = process.env.PG_DOCKER_CONTAINER;
const target = process.env.CATALOG_POOL_PG ?? (container ? "-U postgres" : undefined);
if (!container) noteSkippedPg("tutor-calendars.pg.test.ts");

const DATABASE = `tutor_calendars_test_${process.pid}`;
const sqlFile = (name: string) =>
  readFileSync(path.resolve(__dirname, "../../../supabase", name), "utf8");
function psql(database: string, sql: string) {
  const args = [
    ...target!.split(/\s+/).filter(Boolean),
    ...["-d", database, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"],
  ];
  const [cmd, all] = container
    ? ["docker", ["exec", "-i", container, "psql", ...args]]
    : ["psql", args];
  const out = spawnSync(cmd as string, all as string[], { input: sql, encoding: "utf8" });
  if (out.status !== 0) throw new Error(out.stderr || `psql failed (${out.status})`);
  return out.stdout.trim();
}
const run = (sql: string) => psql(DATABASE, sql);

const id = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const [TUTOR, LEO, OTHER, CAL, AFF, LINK] = [1, 2, 3, 4, 5, 6].map(id);
const settle = () => run(`update tutor_calendars set sync_at = now() + interval '1 day'`);
const due = () => run(`select sync_at <= now() from tutor_calendars where id = '${CAL}'`) === "t";
const add = (n: number, tutor = TUTOR) =>
  run(`insert into tutor_own_sessions (id, tutor_user_id, student_user_id, starts_at, minutes)
       values ('${id(n)}', '${tutor}', '${LEO}', now() + interval '${n} days', 60)`);

describe.skipIf(!target)("tutors' calendars", { timeout: 30_000 }, () => {
  const migration = sqlFile("migrations/20261229100000_tutor_calendars.sql");
  const connections = sqlFile("migrations/20261229110000_tutor_connections.sql");
  beforeAll(() => {
    psql("postgres", `create database ${DATABASE}`);
    run(`create table public.users (id uuid primary key);
         insert into users values ('${TUTOR}'), ('${LEO}'), ('${OTHER}');
         create table tutor_affiliates (id uuid primary key, tutor_user_id uuid references users(id) on delete cascade);
         insert into tutor_affiliates values ('${AFF}', '${TUTOR}');
         create table tutor_affiliate_redemptions (id uuid primary key,
           affiliate_id uuid references tutor_affiliates(id) on delete cascade, removed_at timestamptz,
           student_user_id uuid);
         create table tutor_settings (tutor_user_id uuid primary key references users(id) on delete cascade,
           zoom_link text, zoom_connected_at timestamptz, tour_seen_at timestamptz);
         ${sqlFile("migrations/20261026120001_calendar_feed_tokens.sql")}
         create table bookings (tutor_id uuid, student_id uuid, cohort_id uuid,
           scheduled_start timestamptz, scheduled_end timestamptz, status text);
         create table sessions (tutor_id uuid, cohort_id uuid,
           scheduled_start timestamptz, scheduled_end timestamptz, status text);
         ${sqlFile("migrations/20261222209300_tutor_own_sessions.sql")}
         ${sqlFile("migrations/20261229090000_own_session_times.sql")}
         create table session_transcripts (id uuid primary key default gen_random_uuid(), tutor_user_id uuid,
           student_user_id uuid, cohort_id uuid, booking_id uuid, session_id uuid, source text, body text,
           zoom_meeting_uuid text unique);
         insert into session_transcripts (source, body, zoom_meeting_uuid) values ('zoom', 'Before.', 'before');
         ${migration}
         ${connections}`);
    // they can be run a second time
    run(migration);
    run(connections);
  });
  afterAll(() => {
    psql("postgres", `drop database if exists ${DATABASE} with (force)`);
  });
  beforeEach(() => {
    run(`delete from tutor_calendars; delete from tutor_own_sessions; delete from tutor_settings;
         delete from tutor_affiliate_redemptions;
         insert into tutor_calendars (id, tutor_user_id, provider) values ('${CAL}', '${TUTOR}', 'google')`);
    settle();
  });

  it("is due after a session is added, moved, canceled or deleted, and after nothing else", () => {
    const after = (sql: string, want: boolean) => {
      settle();
      run(sql);
      expect(due(), sql).toBe(want);
    };
    add(11);
    expect(due()).toBe(true);
    const one = `tutor_own_sessions set %s where id = '${id(11)}'`;
    after(`update ${one.replace("%s", "starts_at = starts_at + interval '1 hour'")}`, true);
    after(`update ${one.replace("%s", "status_text = 'Went well.'")}`, false);
    after(
      `select move_own_sessions('${TUTOR}', '${LEO}', array['${id(11)}']::uuid[],
         array(select starts_at from tutor_own_sessions), array[now() + interval '20 days'])`,
      true
    );
    after(`update ${one.replace("%s", "canceled_at = now()")}`, true);
    after(`delete from tutor_own_sessions`, true);
    after(`insert into tutor_settings (tutor_user_id) values ('${TUTOR}')`, false);
    after(`update tutor_settings set zoom_link = 'https://zoom.us/j/1'`, true);
    after(`update tutor_settings set tour_seen_at = now()`, false);
    after(`insert into tutor_affiliate_redemptions values ('${LINK}', '${AFF}')`, true);
    after(`update tutor_affiliate_redemptions set removed_at = now()`, true);
    settle();
    add(12, OTHER);
    expect(due()).toBe(false);
  });

  it("is run by one at a time, and by another once that one is long gone", () => {
    add(11);
    const claim = `select count(*) from claim_tutor_calendars('${TUTOR}', 5)`;
    expect(run(claim)).toBe("1");
    expect(run(claim)).toBe("0");
    run(`update tutor_calendars set claimed_until = now() - interval '1 second'`);
    expect(run(`select count(*) from claim_tutor_calendars(null, 5)`)).toBe("1");
  });

  it("stays due when something changed during the run", () => {
    const end = (saw: string, claim: string) =>
      run(
        `select finish_tutor_calendar('${CAL}', '${claim}', '${saw}', now() + interval '1 day', 0)`
      );
    const begin = () =>
      run(`select claimed_until || '|' || sync_at from claim_tutor_calendars('${TUTOR}', 1)`).split(
        "|"
      );
    add(11);
    let [claim, saw] = begin();
    add(12);
    end(saw, claim);
    expect(due()).toBe(true);
    [claim, saw] = begin();
    // one that lost its hold ends nothing
    end(saw, "2020-01-01");
    expect(due()).toBe(true);
    end(saw, claim);
    expect(due()).toBe(false);
  });

  it("hands a run what was last seen, and keeps the new columns as closed as their tables", () => {
    run(`update tutor_calendars set checked_at = '2026-12-29T00:00:00Z', sync_at = now()`);
    expect(run(`select checked_at is not null from claim_tutor_calendars('${TUTOR}', 1)`)).toBe(
      "t"
    );
    const token = "T".repeat(43);
    run(`insert into calendar_feed_tokens (user_id, token, fetched_at, fetched_by)
         values ('${TUTOR}', '${token}', now(), 'apple')`);
    expect(() => run(`update calendar_feed_tokens set fetched_by = 'someone'`)).toThrow(
      /fetched_by/
    );
    expect(
      run(`select bool_or(has_column_privilege(r, c.table_name::regclass, c.column_name, 'select, update'))
             from unnest(array['anon', 'authenticated']) r, information_schema.columns c
            where c.table_schema = 'public' and (c.table_name, c.column_name) in
              (('tutor_calendars', 'checked_at'), ('calendar_feed_tokens', 'fetched_at'))`)
    ).toBe("f");
  });

  it("keeps a transcript with all its recordings, and none of them for a second session", () => {
    const keep = (parts: string, own: number | null, tutor = TUTOR) =>
      run(`select keep_zoom_transcript('${tutor}', array[${parts}]::text[], 'Words.',
             p_own_session => ${own ? `'${id(own)}'` : "null"})`);
    const has = (n: number) =>
      run(`select transcript is not null and transcript_at is not null
             from tutor_own_sessions where id = '${id(n)}'`);
    for (const n of [11, 12, 13]) add(n);
    expect(keep("'a', 'b'", 11)).toBe("t");
    // the second part of the first, on its own or beside a new one
    expect(keep("'b'", 12)).toBe("f");
    expect(keep("'c', 'b'", 12)).toBe("f");
    expect(has(12)).toBe("f");
    expect(keep("'b'", null)).toBe("f");
    // one kept before this table was there
    expect(keep("'before'", 12)).toBe("f");
    expect(keep("", 12)).toBe("f");
    expect(keep("'c'", 12, OTHER)).toBe("f");
    expect(keep("'c'", 12)).toBe("t");
    // its own is never written over
    expect(keep("'d'", 12)).toBe("f");
    expect(keep("'d', 'e'", null)).toBe("t");
    expect(keep("'e'", 13)).toBe("f");
    // a deleted transcript lets its recordings go
    run(`delete from session_transcripts where zoom_meeting_uuid = 'd'`);
    expect(keep("'e'", 13)).toBe("t");
  });

  it("leaves one alone that waits for the tutor; keeps one live connection each", () => {
    run(`update tutor_calendars set state = 'again', sync_at = null`);
    add(11);
    expect(run(`select sync_at is null from tutor_calendars`)).toBe("t");
    const another = `insert into tutor_calendars (tutor_user_id, provider) values ('${TUTOR}', 'microsoft')`;
    expect(() => run(another)).toThrow(/tutor_calendars_one_each/);
    run(`update tutor_calendars set state = 'leaving'`);
    run(another);
  });

  it("lets no browser in, goes with the tutor, and can be undone", () => {
    expect(
      run(`select count(*) from pg_class where relname in ('tutor_calendars', 'tutor_calendar_events')
           and relrowsecurity`)
    ).toBe("2");
    // asked, never tried: calling a function a role may not call can bring down this image's whole server
    expect(
      run(`select bool_or(has_table_privilege(r, t, 'select, insert, update, delete'))
             from unnest(array['anon', 'authenticated']) r,
                  unnest(array['tutor_calendars', 'tutor_calendar_events', 'zoom_recordings_kept']) t`)
    ).toBe("f");
    expect(
      run(`select count(*) from unnest(array['anon', 'authenticated']) r, pg_proc p
            where p.proname in ('claim_tutor_calendars', 'finish_tutor_calendar', 'tutor_calendar_due',
              'keep_zoom_transcript')
              and has_function_privilege(r, p.oid, 'execute')`)
    ).toBe("0");
    add(11);
    run(`insert into tutor_calendar_events values ('${CAL}', '${id(11)}', 'e', 'h', now())`);
    run(`begin; delete from users where id = '${TUTOR}'; commit`);
    expect(run(`select count(*) from tutor_calendar_events`)).toBe("0");
    const added = `select count(*) from information_schema.columns where table_schema = 'public'
      and table_name not in ('tutor_own_sessions', 'session_transcripts') and (column_name in ('checked_at', 'sent_at', 'fetched_at', 'fetched_by')
        or (column_name like 'zoom_%' and column_name not in ('zoom_link', 'zoom_connected_at')))`;
    expect(run(added)).toBe("11");
    run(sqlFile("rollbacks/20261229110000_tutor_connections.down.sql"));
    expect(run(added)).toBe("0");
    expect(run(`select to_regclass('public.zoom_recordings_kept') is null`)).toBe("t");
    run(sqlFile("rollbacks/20261229100000_tutor_calendars.down.sql"));
    add(12, OTHER);
  });
});
