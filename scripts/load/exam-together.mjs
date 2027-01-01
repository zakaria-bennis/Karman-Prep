// A school hands in the last part of its exam in the same few seconds, through the site's own code: made-up
// students on the private copy, each with their own answers. Some press twice, some send again because no answer
// came. Then the database is read: every exam closed, every answer there once and under its own student, the
// coins given once. Needs the private copy and the site on SITE (development, which knows x-dev-as).
// OPEN=1 only makes the students and leaves them at the last part (database-stops.mjs).
//   node scripts/load/exam-together.mjs <people> <seconds they come in> <a finished exam's student> [form]
import { execFileSync } from "node:child_process";
const SITE = process.env.SITE ?? "http://127.0.0.1:3400";
const DB = process.env.DB ?? "supabase_db_karman-student";
if (!/^http:\/\/127\.0\.0\.1:/.test(SITE)) throw new Error("only this computer's own site");
const [people, seconds, from, form = "99"] = process.argv.slice(2);
if (
  !/^\d+$/.test(people) ||
  !/^[\d.]+$/.test(seconds) ||
  !/^\w+$/.test(from) ||
  !/^\d+$/.test(form)
)
  throw new Error("usage: exam-together.mjs <people> <seconds> <student> [form]");
const sql = (text) =>
  execFileSync(
    "docker",
    ["exec", "-i", DB, "psql", "-U", "postgres", "-XAtq", "-v", "ON_ERROR_STOP=1"],
    { input: text, encoding: "utf8", maxBuffer: 1 << 28 }
  ).trim();
const clear = `set session_replication_role = replica;
  do $$ declare t record; begin
    for t in select table_name, column_name from information_schema.columns join information_schema.tables using (table_schema, table_name)
      where table_schema = 'public' and table_type = 'BASE TABLE' and data_type = 'text' and column_name in ('student_id', 'clerk_id', 'user_id')
    loop execute format('delete from public.%I where %I like %L', t.table_name, t.column_name, 'dev\\_together\\_%'); end loop; end $$;
  delete from public.exam_responses r where not exists (select 1 from public.exam_sittings s where s.id = r.sitting_id);
  set session_replication_role = default;`;

sql(`${clear}
  insert into public.users (id, clerk_id, role, email, first_name, time_zone, onboarding_completed_at, goal_sat_score, sat_test_date)
  select gen_random_uuid(), 'dev_together_' || n, 'student', 'dev_together_' || n || '@example.invalid', 'Made' || n, time_zone,
         now(), goal_sat_score, sat_test_date
    from public.users, generate_series(1, ${people}) n where clerk_id = '${from}';
  insert into public.exam_sittings (id, student_id, form, time_zone, opened_by, started_at, plan)
  select gen_random_uuid(), 'dev_together_' || n, s.form, s.time_zone, s.opened_by, now() - interval '2 hours',
         s.plan || jsonb_build_object('modules', (select jsonb_agg(case when m ->> 'key' = 'm2'
             then m || jsonb_build_object('startedAt', to_char(now() at time zone 'utc' - interval '5 minutes', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'endedAt', null)
             else m end order by i) from jsonb_array_elements(s.plan -> 'modules') with ordinality x(m, i)))
    from public.exam_sittings s, generate_series(1, ${people}) n where s.student_id = '${from}' and s.form = ${form};
  insert into public.exam_responses (sitting_id, module, position, question_id, answer, is_correct, trial, seconds, changes, flagged, updated_at, student_id)
  select t.id, r.module, r.position, r.question_id, r.answer, r.is_correct, r.trial, r.seconds, r.changes, r.flagged, now() - interval '30 minutes', t.student_id
    from public.exam_sittings t join public.exam_sittings s on s.student_id = '${from}' and s.form = ${form}
    join public.exam_responses r on r.sitting_id = s.id and r.module <> 'm2'
   where t.student_id like 'dev\\_together\\_%';`);
if (process.env.OPEN) {
  console.log(`${people} students have the exam's last part open`);
  process.exit(0);
}
const sittings = JSON.parse(
  sql(`select jsonb_agg(jsonb_build_object('who', student_id, 'id', id, 'n', split_part(student_id, '_', 3)::int,
    'asks', (select m -> 'questionIds' from jsonb_array_elements(plan -> 'modules') m where m ->> 'key' = 'm2')))
    from public.exam_sittings where student_id like 'dev\\_together\\_%'`)
);
/** Nobody has their neighbour's answers. */
const given = (n, i) => ["A", "B", "C", "D"][Math.floor(n / 4 ** (i % 6)) % 4];

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const took = [];
const told = { taken: 0, refused: {}, lost: 0 };
async function send(s) {
  const at = performance.now();
  const answeredAt = new Date().toISOString();
  const answers = s.asks.map((questionId, i) => ({
    ...{ questionId, answer: given(s.n, i), seconds: 20, changes: 0, flagged: false, answeredAt },
  }));
  const res = await fetch(`${SITE}/api/play/exam`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-dev-as": s.who, origin: SITE },
    body: JSON.stringify({ sittingId: s.id, module: "m2", answers, timeUp: false }),
    signal: AbortSignal.timeout(Number(process.env.GIVES_UP ?? 120_000)),
  });
  const out = await res.json();
  took.push(performance.now() - at);
  if (!out.ok) throw new Error(out.error ?? String(res.status));
  return out;
}
/** As the screen does: what was not taken is sent again. */
async function person(s) {
  await wait(Math.random() * Number(seconds) * 1000);
  for (let attempt = 1; attempt <= 6; attempt++) {
    const sent = [send(s), ...(s.n % 3 === 0 && attempt === 1 ? [send(s)] : [])];
    const out = await Promise.allSettled(sent);
    for (const o of out)
      if (o.status === "rejected")
        told.refused[o.reason.message] = (told.refused[o.reason.message] ?? 0) + 1;
    if (out.some((o) => o.status === "fulfilled")) return void told.taken++;
    await wait(2000 * attempt);
  }
  told.lost++;
}
await Promise.all(sittings.map(person));
took.sort((a, b) => a - b);
const at = (share) => Math.round(took[Math.min(took.length - 1, Math.floor(took.length * share))]);
console.log(
  `${people} students within ${seconds} s: ${told.taken} told it is in, ${told.lost} not`
);
console.log(`refused on the way: ${JSON.stringify(told.refused)}`);
console.log(
  `answered after: middle ${at(0.5)} ms, slowest 5% ${at(0.95)} ms, slowest 1% ${at(0.99)} ms`
);

await wait(5000); // what goes on after the answer: levels, coins
const saved = JSON.parse(
  sql(`select jsonb_agg(jsonb_build_object('who', s.student_id, 'done', s.completed_at is not null and s.result is not null,
      'rows', (select count(*) from public.exam_responses r where r.sitting_id = s.id),
      'theirs', (select count(*) from public.exam_responses r where r.sitting_id = s.id and r.student_id = s.student_id),
      'answers', (select jsonb_object_agg(r.question_id, r.answer) from public.exam_responses r where r.sitting_id = s.id and r.module = 'm2'),
      'graded', (select count(*) from public.exam_responses r where r.sitting_id = s.id and r.module = 'm2' and r.is_correct is not null),
      'coins', s.coins))
    from public.exam_sittings s where s.student_id like 'dev\\_together\\_%'`)
);
const byWho = new Map(saved.map((x) => [x.who, x]));
const wrong = { notClosed: 0, answersLostOrAnothers: 0, rowsWrong: 0, notGraded: 0 };
const coins = {};
for (const s of sittings) {
  const x = byWho.get(s.who);
  if (!x.done) wrong.notClosed++;
  if (s.asks.some((q, i) => x.answers?.[q] !== given(s.n, i))) wrong.answersLostOrAnothers++;
  if (x.rows !== x.theirs || x.rows !== saved[0].rows) wrong.rowsWrong++;
  if (x.graded !== s.asks.length) wrong.notGraded++;
  coins[x.coins] = (coins[x.coins] ?? 0) + 1;
}
console.log(
  `in the database: ${JSON.stringify(wrong)}; coins: how many students have each: ${JSON.stringify(coins)}`
);
if (!process.env.KEEP) sql(clear);
process.exitCode = told.lost || Object.values(wrong).some(Boolean) ? 1 : 0;
