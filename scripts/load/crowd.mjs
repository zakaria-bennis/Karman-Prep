// A crowd on the private copy of the database: N people who each do what people do on an evening, by sending
// the very requests the site sent when one person did it (record.mjs), as their own copy of that person
// (people.mjs). A request waits for those the site waited for, and six at most are open for one action, as in
// the Worker. It measures the database and its API alone: not the Worker, the browser or the outside services.
// node scripts/load/crowd.mjs <recordings> <ids.json folder> <how many people> [seconds] [mix]
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";

const [, , recordings, folder, howMany, seconds = "45", mixName = "evening"] = process.argv;
const TARGET = new URL(process.env.TARGET ?? "http://172.18.0.5:3000");
if (!/^(127\.|172\.1[6-9]\.|172\.2\d\.|localhost$)/.test(TARGET.hostname))
  throw new Error("a local database only");
const N = Number(howMany);
const LENGTH = Number(seconds) * 1000;
const WARM = Math.min(10_000, LENGTH / 4);
const ids = JSON.parse(fs.readFileSync(`${folder}/ids.json`));

/** People at once, of a hundred: what each does, and about how long between two things, in seconds. */
const MIX = {
  evening: [
    {
      share: 45,
      role: "practice",
      every: 60,
      does: { "set-answer": 8, "set-start": 1, "set-finish": 1 },
    },
    { share: 15, role: "exam", every: 15, does: { "exam-save": 1 } },
    { share: 11, role: "practice", every: 60, does: { "today-history": 1 } },
    { share: 4, role: "chat", every: 60, does: { "today-new": 1 } },
    { share: 6, role: "chat", every: 4, does: { "chat-presence": 3, "chat-dm": 2 } },
    { share: 2, role: null, every: 60, does: { "tutor-home": 1 } },
    { share: 1, role: null, every: 60, does: { "teacher-home": 1 } },
    { share: 6, role: null, every: 90, does: { "parent-home": 1 } },
    // the other ten read the website, which asks the database nothing
  ],
  // the same evening on the code from 2027-01-01: an open chat asks one small question every three seconds, and
  // reads the chat when something is new in it (here: twice a minute)
  "evening-new": [],
  today: [{ share: 100, role: "practice", every: 60, does: { "today-history": 1 } }],
  exam: [{ share: 100, role: "exam", every: 15, does: { "exam-save": 1 } }],
};

MIX["evening-new"] = MIX.evening.map((part) =>
  part.does["chat-presence"]
    ? { ...part, every: 3, does: { "chat-presence": 9, "chat-dm": 1 } }
    : part
);

// "only:set-answer": everyone does that one thing, to see what it costs
if (mixName.startsWith("only:")) {
  const name = mixName.slice(5);
  const part = Object.values(MIX)
    .flat()
    .find((p) => p.does[name]);
  MIX[mixName] = [{ share: 100, role: part.role, every: 10, does: { [name]: 1 } }];
}

// the local stack's own well-known secret, for a key of the kind the server uses
const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
const unsigned = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ role: "service_role", exp: 2_000_000_000 })}`;
const secret =
  process.env.LOCAL_JWT_SECRET ?? "super-secret-jwt-token-with-at-least-32-characters-long";
const TOKEN = `${unsigned}.${crypto.createHmac("sha256", secret).update(unsigned).digest("base64url")}`;

const load = (name) => JSON.parse(fs.readFileSync(`${recordings}/${name}.json`));
const examSave = () => {
  const steps = JSON.parse(fs.readFileSync(`${recordings}/exam-open.json`));
  const user = steps.find((s) => s.path.includes("/users?"));
  const save = steps.findLast((s) => s.path.includes("rpc/save_exam_answers"));
  return [user, save].filter(Boolean).map((s, i) => ({ ...s, start: i, end: i + 0.5 }));
};
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
const actions = {};
for (const { does } of MIX[mixName])
  for (const name of Object.keys(does)) {
    const steps = (name === "exam-save" ? examSave() : load(name)).filter(
      (s) => s.status < 400 && s.end
    );
    // an answer is followed by its Next
    if (name === "set-answer") {
      const last = Math.max(...steps.map((s) => s.end));
      steps.push(
        ...load("set-next").map((s) => ({ ...s, start: s.start + last + 1, end: s.end + last + 1 }))
      );
    }
    actions[name] = steps.map((s) => ({
      ...s,
      path: s.path.replace(/^\/rest\/v1/, ""),
      after: steps.flatMap((t, j) => (t !== s && t.end <= s.start ? [j] : [])),
    }));
  }

const md5 = (id, n) => {
  const h = crypto.createHash("md5").update(`${id}:${n}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
const owned = Object.fromEntries(
  Object.entries(ids.rows).map(([role, rows]) => [
    role,
    new Set([...rows, ids.uuid[ids.who[role]]]),
  ])
);
const asked = new Set();
for (const name of ["set-answer", "set-finish"])
  for (const s of actions[name] ?? [])
    for (const m of (s.body ?? "").matchAll(/"(?:question_id|p_question)":"([^"]+)"/g))
      asked.add(m[1]);

/** The ids a recorded start gave its new rows: each start of the crowd makes its own. */
const made = Object.fromEntries(
  Object.entries(actions).map(([name, steps]) => [
    name,
    steps.flatMap((s) =>
      s.method === "POST" && /^\/quiz_runs\?/.test(s.path) && s.body
        ? [JSON.parse(s.body)].flat().map((r) => r.id)
        : []
    ),
  ])
);

/** The recorded request as person n sends it, for the turn-th time. */
function as(text, role, n, turn) {
  if (!role || !text) return text;
  const who = ids.who[role];
  return text.replaceAll(who, `${who}_c${n}`).replace(UUID, (id) => {
    if (owned[role].has(id) || id === ids.openRun) return md5(id, n);
    if (role === "practice" && asked.has(id))
      return ids.questions[(n * 31 + turn * 7 + id.charCodeAt(0)) % ids.questions.length];
    return id;
  });
}
const agent = new http.Agent({ keepAlive: true, maxSockets: 4000 });
const bad = {};
let requests = 0;
let bytes = 0;
const live = { on: false };
function send(step, role, n, turn, fresh) {
  return new Promise((done) => {
    let body = as(step.body, role, n, turn);
    let path = as(step.path, role, n, turn);
    for (const [was, now] of fresh) {
      body = body?.replaceAll(was, now).replace(/"run_key":"/g, `"run_key":"crowd:${now}:`);
      path = path.replaceAll(was, now);
    }
    if (body && step.path.includes("/quiz_run_responses") && step.method === "POST")
      body = body.replace(/"ordinal":\d+/g, `"ordinal":${10 + (turn % 180)}`);
    if (body && step.path.includes("/quiz_response_signals"))
      body = body.replace(/"position":\d+/g, `"position":${10 + (turn % 180)}`);
    const fail = (why) => {
      if (live.on) bad[why] = (bad[why] ?? 0) + 1;
      done(false);
    };
    const req = http.request(
      {
        agent,
        host: TARGET.hostname,
        port: TARGET.port,
        method: step.method,
        path,
        headers: {
          ...step.headers,
          authorization: `Bearer ${TOKEN}`,
          "accept-encoding": "gzip",
          ...(body ? { "content-length": Buffer.byteLength(body) } : {}),
        },
        timeout: 15_000,
      },
      (res) => {
        const parts = [];
        res.on("data", (d) => {
          if (live.on) bytes += d.length;
          if (res.statusCode >= 400) parts.push(d);
        });
        res.on("end", () => {
          if (live.on) requests++;
          if (res.statusCode < 400) return done(true);
          fail(
            `${res.statusCode} ${step.path.split("?")[0]} ${Buffer.concat(parts).toString().slice(0, 140).replace(UUID, "<id>")}`
          );
        });
        res.on("error", () => fail("cut off"));
      }
    );
    req.on("timeout", () => req.destroy(new Error("no answer in 15 s")));
    req.on("error", (e) => fail(e.message));
    req.end(body);
  });
}
/** One thing a person does; true when every request was answered. */
function act(name, role, n, turn) {
  const steps = actions[name];
  const state = steps.map(() => 0); // 0 waits, 1 asked, 2 answered
  const fresh = made[name].map((id) => [id, crypto.randomUUID()]);
  let open = 0;
  let ok = true;
  return new Promise((done) => {
    const go = () => {
      if (state.every((s) => s === 2)) return done(ok);
      for (let i = 0; i < steps.length && open < 6; i++)
        if (state[i] === 0 && steps[i].after.every((j) => state[j] === 2)) {
          state[i] = 1;
          open++;
          send(steps[i], role, n, turn, fresh).then((fine) => {
            ok &&= fine;
            open--;
            state[i] = 2;
            go();
          });
        }
    };
    go();
  });
}
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const took = {};
const failed = {};
const started = performance.now();
const until = started + LENGTH;
async function person(n, part) {
  const names = Object.entries(part.does).flatMap(([name, times]) => Array(times).fill(name));
  let turn = Math.floor(Math.random() * 1000);
  // they come in over the warm-up, and not in step
  await wait(Math.random() * Math.min(part.every * 1000, LENGTH));
  while (performance.now() < until) {
    const name = names[Math.floor(Math.random() * names.length)];
    const from = performance.now();
    const ok = await act(name, part.role, n, turn++);
    if (from - started > WARM && from < until) {
      (took[name] ??= []).push(performance.now() - from);
      if (!ok) failed[name] = (failed[name] ?? 0) + 1;
    }
    await wait(part.every * 1000 * (0.5 + Math.random()));
  }
}
// what the database's containers use of what size.sh gives them: says which goes first
const group = (file) => {
  try {
    return fs.readFileSync(`/sys/fs/cgroup/${file}`, "utf8");
  } catch {
    return "";
  }
};
const usage = () => ({
  at: performance.now(),
  processor:
    Number(group("cpu/docker/cpuacct.usage") || group("cpuacct/docker/cpuacct.usage")) / 1e6,
});
let before = usage();
let after = before;
setTimeout(() => ((live.on = true), (before = usage())), WARM);
setTimeout(() => ((live.on = false), (after = usage())), LENGTH);
const late = [];
const clock = setInterval(() => {
  const from = performance.now();
  setImmediate(() => late.push(performance.now() - from));
}, 200);
const people = [];
const numbers = {};
for (const part of MIX[mixName])
  for (let i = 0; i < Math.round((N * part.share) / 100); i++) {
    numbers[part.role] = (numbers[part.role] ?? 0) + 1;
    people.push(person(numbers[part.role], part));
  }
await Promise.race([Promise.all(people), wait(LENGTH + 16_000)]);
clearInterval(clock);
const at = (list, p) =>
  Math.round(list[Math.min(list.length - 1, Math.floor(list.length * p))] ?? 0);
const row = (name, list) => {
  list.sort((a, b) => a - b);
  return {
    name,
    times: list.length,
    middle: at(list, 0.5),
    slow5: at(list, 0.95),
    slow1: at(list, 0.99),
    failed: failed[name] ?? 0,
  };
};
const all = Object.values(took).flat();
failed.all = Object.values(failed).reduce((a, b) => a + b, 0);
const spent = (LENGTH - WARM) / 1000;
const result = {
  people: N,
  mix: mixName,
  requestsASecond: Math.round(requests / spent),
  mbASecond: +(bytes / spent / 1e6).toFixed(1),
  all: row("all", all),
  actions: Object.entries(took).map(([name, list]) => row(name, list)),
  bad: Object.fromEntries(
    Object.entries(bad)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
  ),
  // processors in use on average (1 = one whole processor), memory now
  msEach: Math.round((after.processor - before.processor) / Math.max(1, all.length)),
  processors: +((after.processor - before.processor) / (after.at - before.at)).toFixed(2),
  memoryMb: Math.round(Number(group("memory/docker/memory.usage_in_bytes")) / 1e6),
  generatorLate: Math.round(Math.max(0, ...late)),
};
if (process.env.JSON_OUT)
  fs.appendFileSync(
    process.env.JSON_OUT,
    JSON.stringify({ ...result, label: process.env.LABEL }) + "\n"
  );
const { all: a } = result;
console.log(
  `${process.env.LABEL ?? ""} ${N} people: ${result.requestsASecond} req/s, ${result.mbASecond} MB/s; action middle ${a.middle}, slowest 5% ${a.slow5}, slowest 1% ${a.slow1} ms; ${a.failed} of ${a.times} failed; processors ${result.processors} (${result.msEach} ms a thing), memory ${result.memoryMb} MB; generator late ${result.generatorLate} ms`
);
if (process.env.ALL) console.table(result.actions);
if (Object.keys(result.bad).length) console.log(result.bad);
process.exit(0);
