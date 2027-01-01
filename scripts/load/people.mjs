// Makes a crowd on the private copy: copies of three made-up people (one who practices, one in an exam, one in
// a class with chat), each with an own past, and one set open to answer. Names, ids and keys follow from the
// number of the copy, so crowd.mjs knows them without asking.
// node scripts/load/people.mjs <local postgres container> <how many> <run to keep open> [folder for ids.json]
import { spawnSync } from "node:child_process";
import fs from "node:fs";

const [, , container, count, openRun, out = "."] = process.argv;
const WHO = {
  practice: "dev_seed_student_pro",
  exam: "dev_walk_fx4",
  chat: "dev_seed_cohort_mate_1",
};
/** The share of the crowd each is copied for. */
const SHARE = { practice: 1, exam: 0.3, chat: 0.2 };
const sql = (text) => {
  const run = spawnSync(
    "docker",
    ["exec", "-i", container, "psql", "-U", "postgres", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"],
    { input: text, encoding: "utf8", maxBuffer: 1 << 28 }
  );
  if (run.status !== 0) throw new Error(run.stderr);
  return run.stdout.trim();
};
const lines = (text) => sql(text).split("\n").filter(Boolean);

// every table that holds something of a person, by the column that names them; then what hangs on those rows
const owned = lines(`
  select c.table_name || '|' || c.column_name || '|' || c.data_type from information_schema.columns c
  join information_schema.tables t using (table_schema, table_name)
  where c.table_schema = 'public' and t.table_type = 'BASE TABLE' and c.data_type in ('text', 'uuid')
    and c.column_name in ('clerk_id', 'student_id', 'user_id', 'student_user_id')`).map((l) =>
  l.split("|")
);
const uuidOf = Object.fromEntries(
  lines(
    `select clerk_id || '|' || id from users where clerk_id in ('${Object.values(WHO).join("','")}')`
  ).map((l) => l.split("|"))
);
const columnsOf = (table) =>
  lines(`select column_name || '|' || data_type || '|' || (is_identity = 'YES' or is_generated = 'ALWAYS' or coalesce(column_default, '') like 'nextval%')
    from information_schema.columns where table_schema = 'public' and table_name = '${table}' order by ordinal_position`).map(
    (l) => l.split("|")
  );
// which columns name a row of another copied table
const links = lines(`
  select c.conrelid::regclass || '|' || a.attname || '|' || c.confrelid::regclass from pg_constraint c
  join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
  where c.contype = 'f' and c.connamespace = 'public'::regnamespace`).map((l) => l.split("|"));
const keys = lines(`
  select c.conrelid::regclass || '|' || a.attname from pg_constraint c
  join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
  where c.contype = 'p' and c.connamespace = 'public'::regnamespace`).map((l) => l.split("|"));

const ids = { who: { ...WHO }, uuid: uuidOf, rows: {} };
const todo = [];
for (const [role, who] of Object.entries(WHO)) {
  const mine = [who, uuidOf[who]];
  const has = owned.filter(
    ([table]) =>
      !["booking_requests", "bookings", "cohort_members"].includes(table) || role === "chat"
  );
  const counts = lines(
    has
      .map(
        ([t, c]) =>
          `select '${t}|${c}' from ${t} where ${c}::text in ('${mine.join("','")}') having count(*) > 0`
      )
      .join(" union ")
  ).map((l) => l.split("|"));
  const tables = new Set(counts.map(([t]) => t));
  const own = [];
  for (const [table, column] of counts) {
    const columns = columnsOf(table).filter(([, , made]) => made !== "true");
    const key = keys.filter(([t]) => t === table).map(([, c]) => c);
    const value = ([name, type]) => {
      const q = `s."${name}"`;
      if (type === "uuid") {
        const to = links.find(([t, c]) => t === table && c === name)?.[2];
        const copied = (name === "id" && !to) || (to && tables.has(to)) || name === "user_id";
        // a person without that row copied keeps the original
        return copied ? `md5(${q}::text || ':' || n)::uuid` : q;
      }
      if (type === "text")
        return table === "users" && name === "email"
          ? `'crowd-' || md5(${q} || ':' || n) || '@example.invalid'`
          : name === "client_msg_id" || name.startsWith("stripe_") || name === "code"
            ? `${q} || ':' || n`
            : `replace(replace(${q}, '${who}', '${who}_c' || n), '${uuidOf[who]}', md5('${uuidOf[who]}:' || n)::uuid::text)`;
      return q;
    };
    // what a person has of the past: two in five are new, two in five did a few sets, one in five many
    const past =
      table === "quiz_runs"
        ? `and (s.id = '${openRun}' or (s.completed_at is not null and abs(hashtext(s.id::text || n)) % 33 <
            case when n % 5 < 2 then n % 2 when n % 5 < 4 then 2 + n % 7 else 9 + n % 20 end))`
        : ["quiz_run_responses", "quiz_response_signals"].includes(table)
          ? `and exists (select 1 from quiz_runs r where r.id = md5(s.run_id::text || ':' || n)::uuid)`
          : "";
    own.push({
      table,
      text: `insert into ${table} (${columns.map(([c]) => `"${c}"`).join(", ")})
        select ${columns.map(value).join(", ")} from ${table} s, generate_series(1, ${Math.round(count * SHARE[role])}) n
        where s."${column}"::text in ('${mine.join("','")}') ${past} on conflict do nothing;`,
    });
    for (const k of key)
      if (k === "id" && columns.find(([c, type]) => c === k && type === "uuid"))
        ids.rows[role] = [
          ...(ids.rows[role] ?? []),
          ...lines(`select ${k} from ${table} where "${column}"::text in ('${mine.join("','")}')`),
        ];
  }
  const first = ["users", "quiz_runs", "exam_sittings"];
  own.sort((a, b) => (first.indexOf(b.table) + 1 ? 1 : 0) - (first.indexOf(a.table) + 1 ? 1 : 0));
  todo.push(...own);
}
for (const { table, text } of todo) {
  const from = Date.now();
  try {
    sql(`set session_replication_role = replica; ${text}`);
  } catch (e) {
    console.log(`${table}: ${e.message.split("\n")[0]}`);
    continue;
  }
  if (Date.now() - from > 2000)
    console.log(`${table}: ${Math.round((Date.now() - from) / 1000)} s`);
}
sql("analyze;");
ids.questions = lines(
  "select id from quiz_questions where publish_status = 'publish_ready' order by md5(id::text) limit 4000"
);
ids.openRun = openRun;
// what takes off again what a crowd answered in its open sets, so that each step begins from the same copy
fs.writeFileSync(
  `${out}/clear.sql`,
  `set session_replication_role = replica;
delete from quiz_run_responses where ordinal >= 10 and run_id in (select md5('${openRun}:' || n)::uuid from generate_series(1, ${count}) n);
delete from quiz_response_signals where position >= 10 and run_id in (select md5('${openRun}:' || n)::uuid from generate_series(1, ${count}) n);
delete from quiz_runs where run_key like 'crowd:%';
`
);
fs.writeFileSync(`${out}/ids.json`, JSON.stringify(ids));
console.log(
  sql(
    "select 'people ' || (select count(*) from users where clerk_id like '%\\_c%') || ', sets ' || (select count(*) from quiz_runs where student_id like '%\\_c%') || ', sets hold ' || pg_size_pretty(pg_total_relation_size('quiz_runs'))"
  )
);
