// supabase/migrations/20270101030000_chat_news.sql on a real Postgres: a page is told of every change in its own
// chats and of none in another's, and the list of private chats is whole however many messages there are.
//
// Runs only when CATALOG_POOL_PG names a Postgres it may create a throwaway database on, as psql arguments:
//   CATALOG_POOL_PG="-h /path/to/socket-dir -p 5499 -U postgres" npx vitest run chat-news.pg
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { noteSkippedPg } from "@/test/pg/skipped-note";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const target = process.env.CATALOG_POOL_PG;
noteSkippedPg("chat-news.pg.test.ts");
const ROOT = path.resolve(__dirname, "../../..");
const DATABASE = `chat_news_test_${process.pid}`;
const NAME = "20270101030000_chat_news";
const file = (name: string) => readFileSync(path.join(ROOT, "supabase", name), "utf8");
function psql(database: string, sql: string) {
  const args = [...target!.split(/\s+/).filter(Boolean), "-d", database, "-X", "-q", "-At"];
  const run = spawnSync("psql", [...args, "-v", "ON_ERROR_STOP=1"], {
    input: sql,
    encoding: "utf8",
  });
  if (run.status !== 0) throw new Error(run.stderr || `psql failed (${run.status})`);
  return run.stdout.trim();
}
const sql = (text: string) => psql(DATABASE, text);
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const SETUP = `
do $$ declare r text; begin
  foreach r in array array['service_role', 'anon', 'authenticated'] loop
    if not exists (select 1 from pg_roles where rolname = r) then execute 'create role ' || r; end if;
  end loop;
end $$;
create table public.users (id uuid primary key, clerk_id text, role text, first_name text, last_name text, email text);
create table public.cohorts (id uuid primary key, tutor_user_id uuid, archived_at timestamptz);
create table public.cohort_members (cohort_id uuid, user_id uuid, left_at timestamptz);
create table public.tutor_assignments (tutor_user_id uuid, student_user_id uuid, ended_at timestamptz);
create table public.chat_channels (id uuid primary key, cohort_id uuid);
create table public.chat_messages (id uuid primary key default gen_random_uuid(), channel_id uuid, sender_id uuid,
  slack_message_ts text, content text, media_urls text[], message_type text default 'cohort_message',
  moderation_status text default 'approved', is_pinned boolean, is_highlighted boolean, rejection_message text,
  created_at timestamptz default now(), human_reviewed_at timestamptz);
create table public.direct_messages (id uuid primary key default gen_random_uuid(), sender_id uuid, recipient_id uuid,
  cohort_id uuid, content text, media_urls text[], moderation_status text default 'approved', rejection_message text,
  read_at timestamptz, created_at timestamptz default now(), from_assistant boolean not null default false);
create table public.chat_presence (user_id uuid primary key, seen_at timestamptz, typing_in text, typing_at timestamptz);
create table public.chat_reactions (message_kind text, message_id uuid, user_id uuid, reaction text);
create table public.chat_standing (user_id uuid primary key, paused_at timestamptz);
create table public.chat_channel_reads (user_id uuid, channel_id uuid, scope text, read_at timestamptz);`;

const [MAYA, ANA, OMAR, TUTOR] = [1, 2, 3, 4].map(id) as [string, string, string, string];
const ROOM = id(20);
const beat = (who: string, typing = "null", watch = "null", only = "null") =>
  JSON.parse(sql(`select public.chat_beat('${who}', ${typing}, ${watch}, ${only})`)) as {
    news: string;
    typing: { clerk_id: string }[];
  };
const everyone = () => [MAYA, ANA, OMAR, TUTOR].map((who) => beat(who).news);
/** Who hears of what this does. */
const hear = (change: string) => {
  const before = everyone();
  sql(change);
  const after = everyone();
  return ["maya", "ana", "omar", "tutor"].filter((_, i) => before[i] !== after[i]);
};
const dm = (from: string, to: string, more = "") =>
  `insert into public.direct_messages (sender_id, recipient_id, content${more && `, ${more.split("=")[0]}`})
   values ('${from}', '${to}', 'hello'${more && `, ${more.split("=")[1]}`});`;
const threads = (who: string) =>
  sql(`select clerk_id, content, from_me, unread from public.chat_threads('${who}')`);

describe.skipIf(!target)("the chat's news on Postgres", () => {
  beforeAll(() => {
    psql("postgres", `create database ${DATABASE}`);
    sql(SETUP);
    for (let i = 0; i < 2; i++) sql(file(`migrations/${NAME}.sql`));
  });
  afterAll(() => psql("postgres", `drop database if exists ${DATABASE}`));
  beforeEach(() =>
    sql(`truncate public.users, public.cohorts, public.cohort_members, public.tutor_assignments, public.chat_channels,
        public.chat_messages, public.direct_messages, public.chat_presence, public.chat_reactions, public.chat_standing,
        public.chat_channel_reads, public.chat_changes;
      insert into public.users values ('${MAYA}', 'maya', 'student', 'Maya', 'Lee', 'm@example.invalid'),
        ('${ANA}', 'ana', 'student', 'Ana', 'Lee', 'a@example.invalid'),
        ('${OMAR}', 'omar', 'student', 'Omar', 'Lee', 'o@example.invalid'),
        ('${TUTOR}', 'tutor', 'tutor', 'Jo', 'Lee', 't@example.invalid');
      insert into public.cohorts values ('${id(10)}', '${TUTOR}', null);
      insert into public.cohort_members values ('${id(10)}', '${MAYA}', null), ('${id(10)}', '${ANA}', null);
      insert into public.chat_channels values ('${ROOM}', '${id(10)}');`)
  );

  it("a class message is news for its class and tutor, and for nobody else", () => {
    const said = `insert into public.chat_messages (id, channel_id, sender_id, content, slack_message_ts) values ('${id(30)}', '${ROOM}', '${MAYA}', 'hi', 'p');`;
    const room = ["maya", "ana", "tutor"];
    expect(hear(said)).toEqual(room);
    expect(hear("update public.chat_messages set moderation_status = 'rejected'")).toEqual(room);
    expect(hear("update public.chat_messages set slack_message_ts = '17'")).toEqual([]);
    expect(
      hear(`insert into public.chat_reactions values ('channel', '${id(30)}', '${ANA}', 'heart')`)
    ).toEqual(room);
    expect(hear("delete from public.chat_reactions")).toEqual(room);
  });

  it("a private message, its being read and a pause are news for those it is about", () => {
    const two = ["maya", "ana"];
    expect(hear(dm(MAYA, ANA))).toEqual(two);
    expect(hear("update public.direct_messages set read_at = now()")).toEqual(two);
    expect(hear("update public.direct_messages set read_at = read_at")).toEqual([]);
    expect(hear(`insert into public.chat_standing values ('${OMAR}', now())`)).toEqual(["omar"]);
  });

  it("one who left the class hears nothing more of it, nor the tutor of a closed one", () => {
    sql(`update public.cohort_members set left_at = now() where user_id = '${ANA}';
      update public.cohorts set archived_at = now();`);
    expect(
      hear(
        `insert into public.chat_messages (channel_id, sender_id, content) values ('${ROOM}', '${MAYA}', 'hi')`
      )
    ).toEqual(["maya"]);
  });

  it("says who is typing where, for seven seconds, and writes little for one who only reads", () => {
    beat(MAYA, `'dm:${ANA}'`);
    const seen = () => beat(ANA, "null", `'dm:${ANA}'`, `'${MAYA}'`).typing.map((p) => p.clerk_id);
    expect(seen()).toEqual(["maya"]);
    expect(beat(ANA, "null", `'dm:${ANA}'`, `'${OMAR}'`).typing).toEqual([]);
    sql("update public.chat_presence set typing_at = now() - interval '8 seconds'");
    expect(seen()).toEqual([]);
    const noted = () =>
      sql(`select xmin, typing_in is null from public.chat_presence where user_id = '${ANA}'`);
    const first = noted();
    beat(ANA);
    expect(noted()).toBe(first);
    sql(
      `update public.chat_presence set seen_at = now() - interval '31 seconds' where user_id = '${ANA}'`
    );
    const later = noted();
    beat(ANA);
    expect(noted()).not.toBe(later);
  });

  it("lists every private chat, with its newest message and its unread ones, past any number of messages", () => {
    sql(`insert into public.users select gen_random_uuid(), 'k' || n, 'student', 'K', null, 'k@example.invalid' from generate_series(1, 40) n;
      insert into public.direct_messages (sender_id, recipient_id, content, created_at)
      select u.id, '${TUTOR}', 'message ' || n, now() - (100 - n) * interval '1 minute' from public.users u, generate_series(1, 30) n
      where u.clerk_id like 'k%';`);
    const rows = threads(TUTOR).split("\n");
    expect(rows).toHaveLength(40);
    expect(new Set(rows.map((r) => r.replace(/^k\d+/, "")))).toEqual(new Set(["|message 30|f|30"]));
  });

  it("says when the assistant wrote last, under the tutor's account, and the student's stays unread", () => {
    sql(`${dm(OMAR, TUTOR)}
      insert into public.direct_messages (sender_id, recipient_id, content, from_assistant, created_at)
      values ('${TUTOR}', '${OMAR}', 'automated', true, now() + interval '1 second');`);
    const last = (who: string) =>
      sql(`select content, from_me, from_assistant, unread from public.chat_threads('${who}')`);
    expect([last(TUTOR), last(OMAR)]).toEqual(["automated|t|t|1", "automated|f|t|1"]);
  });

  it("leaves out what the person may not know of", () => {
    sql(
      dm(ANA, MAYA, "moderation_status='flagged'") + dm(OMAR, MAYA, "moderation_status='rejected'")
    );
    // held for review: its writer sees it, the other does not
    expect([threads(MAYA), threads(ANA)]).toEqual(["", "maya|hello|t|0"]);
    sql(
      dm(ANA, TUTOR, "moderation_status='flagged'") + dm(OMAR, TUTOR, "moderation_status='flagged'")
    );
    // the tutor reviews their own students' alone
    expect(threads(TUTOR)).toBe("ana|hello|f|1");
  });

  it("never lists a message that was stopped as the last one, not for its writer either", () => {
    sql(dm(OMAR, MAYA, "moderation_status='rejected'"));
    expect(threads(OMAR)).toBe("");
    sql(`insert into public.direct_messages (sender_id, recipient_id, content, created_at)
      values ('${OMAR}', '${MAYA}', 'earlier', now() - interval '1 hour')`);
    expect(threads(OMAR)).toBe("maya|earlier|t|0");
  });

  it("keeps a former tutor, now a student, out of the chats they had as a tutor", () => {
    sql(`update public.users set role = 'student' where id = '${TUTOR}';
      insert into public.tutor_assignments values ('${TUTOR}', '${OMAR}', now());
      ${dm(OMAR, TUTOR)} ${dm(MAYA, TUTOR, `cohort_id='${id(10)}'`)}`);
    expect(threads(TUTOR)).toBe("");
  });

  it("counts each class's unread, by kind, since each was last read", () => {
    sql(`insert into public.chat_messages (channel_id, sender_id, content, message_type, moderation_status, created_at) values
        ('${ROOM}', '${TUTOR}', 'a', 'announcement', 'approved', now()), ('${ROOM}', '${ANA}', 'b', 'cohort_message', 'approved', now()),
        ('${ROOM}', '${ANA}', 'c', 'cohort_message', 'flagged', now()), ('${ROOM}', '${MAYA}', 'd', 'cohort_message', 'approved', now()),
        ('${ROOM}', '${ANA}', 'e', 'cohort_message', 'approved', now() - interval '8 days');`);
    const counts = () =>
      sql(
        `select chat, announcements from public.chat_class_unread('${MAYA}', array['${ROOM}', '${id(99)}']::uuid[])`
      );
    expect(counts()).toBe("1|1\n0|0");
    sql(`insert into public.chat_channel_reads values ('${MAYA}', '${ROOM}', 'chat', now())`);
    expect(counts()).toBe("0|1\n0|0");
    // written before it was read, and let through after
    sql(
      `update public.chat_messages set moderation_status = 'approved', human_reviewed_at = now(), created_at = now() - interval '2 hours' where content = 'c'`
    );
    expect(counts()).toBe("1|1\n0|0");
  });

  it("is the server's alone, and is undone whole", () => {
    const open = sql(`select count(*) from pg_proc p, unnest(array['anon', 'authenticated']) r
      where p.proname in ('chat_beat', 'chat_threads', 'chat_class_unread', 'chat_changed') and has_function_privilege(r, p.oid, 'execute')`);
    expect(open).toBe("0");
    sql(file(`rollbacks/${NAME}.down.sql`));
    sql(dm(MAYA, ANA));
    sql(file(`migrations/${NAME}.sql`));
  });
});
