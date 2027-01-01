// The parents' evening report for a crowd: made-up families on the private copy, the site's own job, and a stand-in
// for the email provider on this computer that is sometimes busy and sometimes takes an email but never answers.
// Then each family must have got its own report, once. Nothing leaves this computer.
//   1. node scripts/load/emails-together.mjs <families>
//   2. the site, started with what the line it prints says
// Needs the private copy. Runs until nobody waits; between runs the ten minutes before a second try are skipped.
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
const SITE = process.env.SITE ?? "http://127.0.0.1:3400";
const DB = process.env.DB ?? "supabase_db_karman-student";
const PORT = 3997;
if (!/^http:\/\/127\.0\.0\.1:/.test(SITE)) throw new Error("only this computer's own site");
const people = Number(process.argv[2]);
if (!Number.isInteger(people) || people < 1)
  throw new Error("usage: emails-together.mjs <families>");
const sql = (text) =>
  execFileSync(
    "docker",
    ["exec", "-i", DB, "psql", "-U", "postgres", "-XAtq", "-v", "ON_ERROR_STOP=1"],
    { input: text, encoding: "utf8", maxBuffer: 1 << 28 }
  ).trim();
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const got = []; // what the provider has taken: one for each key, as the real one does
const keys = new Set();
const odd = { busy: 0, silent: 0, again: 0 };
createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d));
  req.on("end", () => {
    const answer = (status, out) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(out));
    };
    const luck = Math.random();
    if (luck < 0.05) {
      odd.busy++;
      return answer(429, {
        name: "rate_limit_exceeded",
        message: "Too many requests",
        statusCode: 429,
      });
    }
    const key = req.headers["idempotency-key"] ?? `none-${got.length}`;
    if (keys.has(key)) odd.again++;
    else {
      keys.add(key);
      const mail = JSON.parse(body);
      got.push({ to: [mail.to].flat()[0], text: `${mail.subject} ${mail.html}` });
    }
    if (luck < 0.08) {
      odd.silent++;
      return req.socket.destroy();
    }
    answer(200, { id: crypto.randomUUID() });
  });
}).listen(PORT, "127.0.0.1");

const clear = `set session_replication_role = replica;
  delete from public.parent_daily_email_log l using public.users u where u.id = l.parent_user_id and u.clerk_id like 'dev\\_evening\\_%';
  delete from public.parent_student_links l using public.users u where u.id = l.parent_user_id and u.clerk_id like 'dev\\_evening\\_%';
  delete from public.plan_grants where user_id like 'dev\\_evening\\_%';
  delete from public.users where clerk_id like 'dev\\_evening\\_%';
  set session_replication_role = default;`;
const zone = sql(
  "select name from pg_timezone_names where extract(hour from now() at time zone name) = 20 and name like '%/%' and name !~ 'posix|Etc' order by name limit 1"
);
sql(`${clear}
  insert into public.users (id, clerk_id, role, email, first_name, time_zone, created_at)
  select gen_random_uuid(), 'dev_evening_' || r || '_' || n, r, r || n || '@example.invalid',
         case r when 'student' then 'Child' || n || 'x' else 'Parent' || n end, '${zone}', now() - interval '9 days'
    from generate_series(1, ${people}) n, (values ('student'), ('parent')) v(r);
  insert into public.plan_grants (user_id, plan_id, source, starts_at)
  select clerk_id, 'cohort', 'admin', now() - interval '9 days' from public.users where clerk_id like 'dev\\_evening\\_student\\_%';
  insert into public.parent_student_links
  select p.id, s.id, now() - interval '9 days' from public.users p
    join public.users s on s.clerk_id = replace(p.clerk_id, 'parent', 'student') where p.clerk_id like 'dev\\_evening\\_parent\\_%';`);
console.log(`${people} families, their evening in ${zone}. Waiting for the site, started with:
  DAILY_PARENT_EMAIL=on RESEND_BASE_URL=http://127.0.0.1:${PORT} RESEND_API_KEY=re_standin CRON_SECRET=standin-for-the-crowd-test`);
const run = () =>
  fetch(`${SITE}/api/cron/retry-failed-emails`, {
    method: "POST",
    headers: { authorization: "Bearer standin-for-the-crowd-test" },
  }).then(
    (r) => r.status,
    () => 0
  );
while (
  !(await fetch(SITE).then(
    (r) => r.ok,
    () => false
  ))
)
  await wait(2000);
const left = () =>
  Number(
    sql(`select count(*) from public.users u where clerk_id like 'dev\\_evening\\_parent\\_%' and not exists
      (select 1 from public.parent_daily_email_log l where l.parent_user_id = u.id and l.status in ('sent', 'skipped'))`)
  );
let runs = 0;
const began = Date.now();
const each = [];
for (let waiting = people; waiting && runs < 200; waiting = left()) {
  // now and then the next run begins while the last one is still at work
  const at = Date.now();
  const statuses = await Promise.all(runs % 4 === 3 ? [run(), wait(300).then(run)] : [run()]);
  each.push(Date.now() - at);
  runs += statuses.length;
  if (statuses.some((s) => s !== 200)) console.log(`a run answered ${statuses}`);
  sql(
    "update public.parent_daily_email_log set tried_at = tried_at - interval '11 minutes' where status in ('sending', 'failed')"
  );
}
const mine = got.filter((m) => /^parent\d+@example\.invalid$/.test(m.to));
const times = new Map();
let anothers = 0;
for (const m of mine) {
  times.set(m.to, (times.get(m.to) ?? 0) + 1);
  const named = [...m.text.matchAll(/Child(\d+)x/g)].map((x) => x[1]);
  if (!named.length || named.some((n) => m.to !== `parent${n}@example.invalid`)) anothers++;
}
const twice = [...times.values()].filter((n) => n > 1).length;
console.log(
  `${runs} runs, ${Math.round((Date.now() - began) / 1000)} s in all, the longest ${Math.round(Math.max(...each) / 1000)} s; ${times.size} of ${people} families have their report, ${twice} have it twice, ${anothers} name another child; still waiting ${left()}`
);
console.log(
  `the provider was busy ${odd.busy} times, took it without an answer ${odd.silent} times, was asked again ${odd.again} times`
);
if (!process.env.KEEP) sql(clear);
process.exit(times.size === people && !twice && !anothers ? 0 : 1);
