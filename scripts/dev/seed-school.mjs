#!/usr/bin/env node
/*
 * Made-up schools for the school portal, on a local database only (it refuses any other host).
 * Usage: node scripts/dev/seed-school.mjs   then open /dev/as?who=<id>&to=/school
 *
 *   Riverton High   dev_seed_riverton_admin      Carmen Ortiz, school admin: every class
 *                   dev_seed_riverton_teacher    Tom Alvarez: Period 2 (24 students), Period 5 (12)
 *                   dev_seed_riverton_teacher_2  Nadia Brooks: Junior Seminar (9), a long name (3)
 *                   dev_seed_riverton_teacher_3  Omar Reyes: Morning Group (6), all missing one skill
 *                   dev_seed_riverton_teacher_4  Ines Moreau: Period 7 (8), joined today, nothing practiced
 *                   dev_seed_riverton_teacher_5  Grace Liu: Period 1 (35), One to One (1), Period 3 (0)
 *                   After-school SAT             no teacher and no students yet
 *   On Today: Period 5 shares a mistake on its homework, Period 2 has no single lesson and one
 *   student who is slipping, the Morning Group has a lesson without homework.
 *   On a class's page: Period 2 has scores that rose and fell and a student who left; in Period 5 nobody
 *   moved up; in the Morning Group everyone did; Period 7 is new.
 *   Oakdale         dev_seed_oakdale_teacher     Sam Whitfield, one class of 4: the wall between schools
 *   Newbridge       dev_seed_newbridge_admin     a new school with nothing in it
 *
 * Every person, school and answer is invented. The questions are the invented ones of
 * scripts/dev/seed-practice-math.ts (run `npm run seed:dev` first). Fixed ids, so a second run
 * replaces the first.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const here = dirname(fileURLToPath(import.meta.url));
try {
  for (const line of readFileSync(resolve(here, "../../.env.local"), "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {
  // the variables may already be set
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const host = (() => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
})();
if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) {
  console.error(
    `refusing ${host || "an unreadable address"}: made-up schools go to a local database`
  );
  process.exit(1);
}
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", {
  auth: { persistSession: false },
});

// ---- small helpers -------------------------------------------------------------------------------
const DAY = 86_400_000;
const now = Date.now();
const ago = (days, minutes = 0) => new Date(now - days * DAY - minutes * 60_000).toISOString();
const day = (n) =>
  new Date(now + n * DAY).toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
/** The same "random" number every run. */
let state = 20261222;
const rnd = () => {
  state = (state * 1103515245 + 12345) & 0x7fffffff;
  return state / 0x7fffffff;
};
const hex = (n, len) => n.toString(16).padStart(len, "0");
/** A fixed uuid in this seed's own range: a kind (a letter's worth) and a number. */
const id = (kind, n) => `5c4001ed-${hex(kind, 4)}-4000-8000-${hex(n, 12)}`;
const must = async (p, what) => {
  const { data, error } = await p;
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};
const insert = async (table, rows, what = table) => {
  for (let i = 0; i < rows.length; i += 400)
    await must(db.from(table).insert(rows.slice(i, i + 400)), what);
};

// ---- people --------------------------------------------------------------------------------------
const people = [];
const person = (clerk, first, last, role) => {
  const p = {
    id: id(1, people.length + 1),
    clerk_id: clerk,
    first_name: first,
    last_name: last,
    role,
    email: `${clerk.replace("dev_seed_", "").replaceAll("_", ".")}@school.example.invalid`,
  };
  people.push(p);
  return p;
};
const carmen = person("dev_seed_riverton_admin", "Carmen", "Ortiz", "tutor");
const tom = person("dev_seed_riverton_teacher", "Tom", "Alvarez", "tutor");
const nadia = person("dev_seed_riverton_teacher_2", "Nadia", "Brooks", "tutor");
const sam = person("dev_seed_oakdale_teacher", "Sam", "Whitfield", "tutor");
const omar = person("dev_seed_riverton_teacher_3", "Omar", "Reyes", "tutor");
const ines = person("dev_seed_riverton_teacher_4", "Ines", "Moreau", "tutor");
const grace = person("dev_seed_riverton_teacher_5", "Grace", "Liu", "tutor");
const joan = person("dev_seed_newbridge_admin", "Joan", "Pike", "tutor");

const names = (list) =>
  list.map((n, i) => {
    const [first, ...rest] = n.split(" ");
    return [first, rest.join(" "), i];
  });
let made = 0;
const students = (list) =>
  names(list).map(([first, last]) =>
    person(`dev_seed_rv_student_${++made}`, first, last || null, "student")
  );
const period2 = students([
  "Amara Osei",
  "Ben Carlisle",
  "Camila Duarte",
  "Devon Hughes",
  "Elif Aydin",
  "Finn O'Rourke",
  "Gabriela Santos",
  "Hiro Tanaka",
  "Imani Baptiste",
  "Jonah Feld",
  "Keisha Monroe",
  "Leo Marchetti",
  "Mina Rahimi",
  "Noah Lindqvist",
  "Olivia Park",
  "Pavel Novak",
  "Quinn Delaney",
  "Rosa Jimenez",
  "Samir Haddad",
  "Tessa Wolfe",
  "Uma Krishnan",
  "Victor Alonso",
  "Willa Frost",
  "Xavier Reed",
]);
const period5 = students([
  "Adriana Costa",
  "Brandon Yates",
  "Chiara Romano",
  "Dmitri Volkov",
  "Esme Laurent",
  "Farah Siddiqui",
  "Grant Whitaker",
  "Hana Kobayashi",
  "Isaac Mensah",
  "Jade Thornton",
  "Kofi Boateng",
  "Lena Fischer",
]);
const seminar = students([
  "Marcus Webb",
  "Nora Sullivan",
  "Oscar Delgado",
  "Priya Raman",
  "Ruth Abebe",
  "Stefan Ilic",
  "Talia Greene",
  "Umar Farooq",
  "Vera Lindholm",
]);
const longClass = students([
  "Maximiliana Konstantinopoulou-Featherstonehaugh",
  "Al Bo",
  "Christopher Alexander Montgomery-Wellington",
]);
const oakdale = students(["Dana Oakes", "Eli Oakes", "Fern Oakes", "Gus Oakes"]);
const morning = students([
  "Anika Rao",
  "Bruno Keller",
  "Celia Vance",
  "Dario Pinto",
  "Ella Novak",
  "Felix Grant",
]);
const period7 = students([
  "Gwen Adler",
  "Hugo Lam",
  "Iris Bloom",
  "Jonas Reid",
  "Kira Stone",
  "Luca Ferri",
  "Maya Quist",
  "Nils Berg",
]);
const period1 = students(
  "Ada Bo Cy Di Ed Flo Gil Hal Ida Jo Kai Lou Mae Ned Oz Pia Ray Sue Ty Una Val Wes Xia Yan Zed Abe Bea Cal Dee Eve Fay Gus Hew Ivy Jan"
    .split(" ")
    .map((first, i) => `${first} ${["Archer", "Bellweather", "Castellanos", "Dunn"][i % 4]}`)
);
const alone = students(["Nico Park"]);
const left = students(["Wren Hollis"]);

// ---- schools and classes -------------------------------------------------------------------------
const RIVERTON = id(2, 1);
const OAKDALE = id(2, 2);
const NEWBRIDGE = id(2, 3);
const schools = [
  { id: RIVERTON, name: "Riverton High School", free_until: day(214) },
  { id: OAKDALE, name: "Oakdale Academy", free_until: day(300) },
  { id: NEWBRIDGE, name: "Newbridge High School", free_until: day(362) },
];
const members = [
  { school_id: RIVERTON, user_id: carmen.id, role: "admin" },
  { school_id: RIVERTON, user_id: tom.id, role: "teacher" },
  { school_id: RIVERTON, user_id: nadia.id, role: "teacher" },
  { school_id: RIVERTON, user_id: omar.id, role: "teacher" },
  { school_id: RIVERTON, user_id: ines.id, role: "teacher" },
  { school_id: RIVERTON, user_id: grace.id, role: "teacher" },
  { school_id: OAKDALE, user_id: sam.id, role: "admin" },
  { school_id: NEWBRIDGE, user_id: joan.id, role: "admin" },
];
const cls = (n, school, teacher, name, code, roster) => ({
  row: {
    id: id(3, n),
    school_id: school,
    teacher_user_id: teacher?.id ?? null,
    name,
    join_code: code,
    created_at: ago(60, n),
  },
  roster,
});
const P2 = cls(1, RIVERTON, tom, "Period 2 SAT Prep", "RVP2KM", period2);
const P5 = cls(2, RIVERTON, tom, "Period 5 SAT Prep", "RVP5TW", period5);
const JS = cls(3, RIVERTON, nadia, "Junior Seminar", "RVJSEM", seminar);
const LONG = cls(
  4,
  RIVERTON,
  nadia,
  "Advanced Literature and SAT Reading Workshop, Second Semester",
  "RVLNGC",
  longClass
);
const AFTER = cls(5, RIVERTON, null, "After-school SAT", "RVAFTR", []);
const OAK = cls(6, OAKDALE, sam, "Oakdale Period 1", "QAKDP2", oakdale);
const MORNING = cls(7, RIVERTON, omar, "Morning Group", "RVMRNG", morning);
const P7 = cls(8, RIVERTON, ines, "Period 7 SAT Prep", "RVP7QX", period7);
const P1 = cls(9, RIVERTON, grace, "Period 1 SAT Prep", "RVP3QX", period1);
const ONE = cls(10, RIVERTON, grace, "One to One", "RVQNEX", alone);
const P3 = cls(11, RIVERTON, grace, "Period 3 SAT Prep", "RVP4QX", []);
const classes = [P2, P5, JS, LONG, AFTER, OAK, MORNING, P7, P1, ONE, P3];

// ---- work ----------------------------------------------------------------------------------------
const tags = await must(
  db
    .from("question_skills72")
    .select("question_id, skill_id, quiz_questions!inner(*, answer_choices(*))")
    .eq("quiz_questions.source_pdf", "dev-fixture"),
  "questions"
);
const bySkill = new Map();
for (const t of tags)
  bySkill.set(t.skill_id, [...(bySkill.get(t.skill_id) ?? []), t.quiz_questions]);
for (const list of bySkill.values()) list.sort((a, b) => a.id.localeCompare(b.id));
const LINEAR = "m-linear-functions";
const SLOPE = "m-slope-and-rate-of-change";
const SOLVE = "m-solving-linear-equations";
const MANY = "m-number-of-solutions";
if ((bySkill.get(LINEAR) ?? []).length < 8) {
  console.error("run `npm run seed:dev` first: the invented questions are missing");
  process.exit(1);
}
const frozen = (q) => ({
  student: { ...q, correct_answer: undefined, explanation_text: undefined },
  answer: {
    correctAnswer: q.correct_answer,
    numericTolerance: null,
    reviewedNumericAnswers: null,
    answerFormat: q.answer_format,
  },
  review: { explanation_text: q.explanation_text, explanation_per_choice: null },
});

const runs = [];
const responses = [];
/** One finished (or open) set: `chance` of a right answer, harder questions missed more. */
function run(
  student,
  { kind = "practice-set", scope, skills, daysAgo, minutes = 0, chance, open }
) {
  const n = runs.length + 1;
  const pool = skills.flatMap((s) => (bySkill.get(s) ?? []).map((q) => [q, s]));
  const count = kind === "domain-quiz" ? 12 : 8;
  // everyone gets much the same questions, as a class on one skill does, in their own order
  const start = Math.floor(rnd() * 3);
  const picked = pool
    .slice(start, start + count)
    .concat(pool.slice(0, start))
    .slice(0, count);
  const at = now - daysAgo * DAY - minutes * 60_000;
  const answers = open ? Math.max(1, Math.floor(rnd() * 6)) : picked.length;
  let right = 0;
  const rows = picked.slice(0, answers).map(([q, skill], i) => {
    const hard = (q.difficulty_level - 3) * 0.12;
    const ok = rnd() < chance - hard;
    if (ok) right += 1;
    const wrong = (q.answer_choices ?? []).filter((c) => c.letter !== q.correct_answer);
    // most who miss a question miss it the same way
    const pick = wrong.length
      ? wrong[rnd() < 0.62 ? 0 : Math.floor(rnd() * wrong.length)].letter
      : "7";
    return {
      run_id: id(4, n),
      ordinal: i,
      section_key: "set",
      question_id: q.id,
      skill_id: skill,
      difficulty: q.difficulty_level,
      student_answer: ok ? q.correct_answer : pick,
      is_correct: ok,
      response_time_seconds: 35 + Math.floor(rnd() * 80),
      answered_at: new Date(at + i * 75_000).toISOString(),
    };
  });
  runs.push({
    id: id(4, n),
    student_id: student.clerk_id,
    kind,
    run_key: `school-seed-${n}`,
    scope,
    form: kind === "domain-quiz" ? { title: "Algebra" } : { play: { mode: "set" } },
    snapshots: picked.map(([q]) => frozen(q)),
    started_at: new Date(at).toISOString(),
    completed_at: open ? null : new Date(at + picked.length * 75_000).toISOString(),
    result: open ? null : { right, total: picked.length },
  });
  responses.push(...rows);
}
const set = (student, skill, daysAgo, chance, extra = {}) =>
  run(student, { scope: `set72:${skill}`, skills: [skill], daysAgo, chance, ...extra });

// how each student is doing, 0 (weak) to 1 (strong), and how often they practice
const profile = new Map();
const kinds = [
  "strong",
  "steady",
  "steady",
  "stuck",
  "steady",
  "quiet",
  "strong",
  "steady",
  "new",
  "steady",
];
const chanceOf = { strong: 0.92, steady: 0.76, stuck: 0.6, quiet: 0.66, new: 0.6 };
[...period2, ...period5, ...seminar, ...longClass, ...oakdale].forEach((s, i) => {
  profile.set(s.id, kinds[(i * 7 + 3) % kinds.length]);
});
// eight weeks of practice, thinner further back
for (const s of [...period2, ...period5, ...seminar, ...longClass, ...oakdale]) {
  const k = profile.get(s.id);
  if (k === "new") continue;
  const from = k === "quiet" ? 9 : 0;
  for (let d = 55; d >= from; d -= 1) {
    const keen = k === "strong" ? 0.3 : 0.17;
    if (rnd() < keen * (1 - d / 90))
      set(s, [LINEAR, SLOPE, SOLVE, MANY][Math.floor(rnd() * 4)], d, chanceOf[k], {
        minutes: Math.floor(rnd() * 300),
      });
  }
  // stuck: they keep missing one skill lately
  if (k === "stuck") {
    set(s, SLOPE, 5, 0.25);
    set(s, SLOPE, 2, 0.3);
  }
}
// two weeks that slip: well done, then not
const slipping = period2[4];
for (const d of [8.5, 10, 12]) set(slipping, LINEAR, d, 1.2);
for (const d of [1, 3, 5]) set(slipping, LINEAR, d, 0.45);
// six who all miss one skill on their own, and one who has gone quiet
morning.forEach((s, i) => {
  profile.set(s.id, "steady");
  if (i === 5) return set(s, SOLVE, 12, 0.8);
  set(s, SOLVE, 4, 0.9);
  set(s, SLOPE, 3, i < 4 ? 0.2 : 0.9);
});
period7.forEach((s) => profile.set(s.id, "new"));
// (they take no turn at the "random" numbers, so the classes above stay as they were)
const turn = state;
[...period1, ...alone, ...left].forEach((s, i) => {
  profile.set(s.id, kinds[(i * 3) % kinds.length]);
  for (let d = i % 9; d < 12; d += 3) set(s, SOLVE, d + 0.1, 0.8);
});
state = turn;

// ---- scores: older full tests, which count in a predicted score as the exams from the forms do ----
const scored = (student, ...tests) =>
  tests.forEach(([daysAgo, total]) => {
    const n = runs.length + 1;
    const math = Math.round((total * 0.51) / 10) * 10;
    runs.push({
      id: id(4, n),
      student_id: student.clerk_id,
      kind: "full-test",
      run_key: `school-seed-${n}`,
      scope: "full-test",
      form: { title: "Practice test" },
      snapshots: [frozen(bySkill.get(LINEAR)[0])],
      started_at: ago(daysAgo, 140),
      completed_at: ago(daysAgo),
      result: { right: 60, total: 90, predicted: { total, math, reading: total - math } },
    });
  });
const CHANGES = [130, 100, 130, 10, 100, 10, 130, 80, 110, -50, 150, 70, 130, 90, 80, 90, -40, 140];
period2.slice(6).forEach((s, i) => {
  if (i === 16) return; // no exam at all
  const first = 900 + ((i * 70) % 420);
  if (i === 12) return scored(s, [20, first]);
  scored(s, [50, first], [22, first + 20], [6, first + CHANGES[i]]);
});
period5.forEach((s, i) => scored(s, [80, 1100 + i * 10], [3, 1100 + i * 10 - (i % 3) * 20]));
morning.forEach((s, i) => scored(s, [45, 1000 + i * 40], [4, 1060 + i * 50]));
period1.forEach((s, i) => scored(s, [48, 980 + i * 10], [5, 980 + i * 10 + ((i * 50) % 170) - 50]));
scored(alone[0], [40, 1150], [4, 1210]);
scored(left[0], [40, 800], [4, 1500]);

// ---- homework ------------------------------------------------------------------------------------
const work = [];
const assign = (c, n, kind, target, title, made, due) => {
  const row = {
    id: id(5, n),
    school_id: c.row.school_id,
    class_id: c.row.id,
    assigned_by_user_id: c.row.teacher_user_id ?? carmen.id,
    kind,
    target_id: target,
    title,
    created_at: ago(made),
    due_on: day(due),
  };
  work.push(row);
  return row;
};
const does = (roster, share, fn) =>
  roster.forEach((s, i) => (i * 13) % 24 < share * 24 && fn(s, i));
const chance = (s) => chanceOf[profile.get(s.id)] ?? 0.7;

assign(P2, 1, "skill_practice", SOLVE, "Practice: Solving linear equations", 16, -9);
does(period2, 0.8, (s) => set(s, SOLVE, 10 + rnd() * 5, chance(s)));
assign(P2, 2, "domain_quiz", "algebra", "Domain quiz: Algebra", 8, -2);
does(period2, 0.62, (s) =>
  run(s, {
    kind: "domain-quiz",
    scope: "algebra",
    skills: [LINEAR, SLOPE, SOLVE, MANY],
    daysAgo: 2.2 + rnd() * 4,
    chance: chance(s),
  })
);
assign(P2, 3, "skill_practice", LINEAR, "Practice: Linear functions", 3, 1);
does(period2, 0.45, (s) => set(s, LINEAR, 0.1 + rnd() * 2, chance(s) - 0.1));
period2.slice(9, 11).forEach((s) => set(s, LINEAR, 0.05, 0.6, { open: true }));
assign(P2, 4, "full_length_test", null, "Full-length practice test", 2, 4);
assign(P2, 5, "skill_practice", "rw-transitions-contrast", "Practice: Transitions: contrast", 1, 6);
assign(P5, 6, "skill_practice", SLOPE, "Practice: Slope and rate of change", 6, 0);
does(period5, 0.8, (s) => set(s, SLOPE, 0.1 + rnd() * 5, 0.3));
assign(P5, 7, "skill_practice", MANY, "Practice: Number of solutions", 12, -5);
does(period5, 1, (s) => set(s, MANY, 5 + rnd() * 6, chance(s)));
assign(JS, 8, "skill_practice", LINEAR, "Practice: Linear functions", 4, 3);
does(seminar, 0.3, (s) => set(s, LINEAR, 0.2 + rnd() * 3, chance(s)));
assign(OAK, 9, "skill_practice", LINEAR, "Practice: Linear functions", 4, 2);
does(oakdale, 0.5, (s) => set(s, LINEAR, 0.4 + rnd() * 3, chance(s)));

// ---- the test: some finished, some mid-test (form 99 is the local fixture exam) ------------------
const domains = [
  ["reading", "Information and Ideas", 13],
  ["reading", "Craft and Structure", 14],
  ["reading", "Expression of Ideas", 10],
  ["reading", "Standard English Conventions", 13],
  ["math", "Algebra", 14],
  ["math", "Advanced Math", 14],
  ["math", "Problem-Solving and Data Analysis", 6],
  ["math", "Geometry and Trigonometry", 6],
];
const sittings = [];
const sit = (s, started, going) => {
  const k = chance(s);
  const section = (key) => {
    const list = domains
      .filter((d) => d[0] === key)
      .map(([, name, total]) => ({
        id: name,
        name,
        total,
        right: Math.min(total, Math.round(total * (k - 0.15 + rnd() * 0.25))),
      }));
    const right = list.reduce((n, d) => n + d.right, 0);
    const total = list.reduce((n, d) => n + d.total, 0);
    const score = Math.round((200 + (right / total) * 600) / 10) * 10;
    return { score, low: score - 30, high: score + 30, right, scored: total, domains: list };
  };
  const reading = section("reading");
  const math = section("math");
  const total = reading.score + math.score;
  sittings.push({
    id: id(6, sittings.length + 1),
    student_id: s.clerk_id,
    form: 99,
    time_zone: "America/Chicago",
    opened_by: "window",
    started_at: started,
    plan: { seed: "school" },
    completed_at: going ? null : new Date(Date.parse(started) + 134 * 60_000).toISOString(),
    result: going
      ? null
      : { version: 1, form: 99, total, low: total - 60, high: total + 60, reading, math },
  });
};
period2.slice(0, 6).forEach((s, i) => sit(s, ago(1, 200 + i * 7)));
period2.slice(6, 9).forEach((s, i) => sit(s, ago(0, 24 + i * 13), true));
period5.slice(0, 7).forEach((s, i) => sit(s, ago(20 + i * 4, 200)));
seminar.slice(0, 5).forEach((s, i) => sit(s, ago(35 + i * 3, 200)));

// ---- levels on the 72 skills ---------------------------------------------------------------------
const { SKILL_IDS } = await (async () => {
  const text = readFileSync(resolve(here, "../../src/lib/skills/ids72.ts"), "utf8");
  return { SKILL_IDS: [...text.matchAll(/\n {4}id: "([a-z0-9-]+)"/g)].map((m) => m[1]) };
})();
const levels = [];
const lift = { strong: 1.25, steady: 0.5, stuck: 0.05, quiet: 0.1, new: -9 };
for (const s of [
  ...period2,
  ...period5,
  ...seminar,
  ...longClass,
  ...oakdale,
  ...morning,
  ...period1,
  ...alone,
])
  SKILL_IDS.forEach((skill, i) => {
    // every skill has its own ease, so a class has clear strong and weak places
    const ease = Math.sin(i * 1.7) * 0.6 + Math.cos(i * 0.12) * 1.1;
    const level = Math.max(
      0,
      Math.min(4, Math.round(1.1 + ease + lift[profile.get(s.id)] + (rnd() - 0.5)))
    );
    if (level > 0)
      levels.push({
        student_id: s.clerk_id,
        skill_id: skill,
        level,
        sets: level,
        updated_at: ago(rnd() * 20),
      });
  });

// ---- write ---------------------------------------------------------------------------------------
const clerks = people.map((p) => p.clerk_id);
await must(
  db
    .from("schools")
    .delete()
    .in(
      "id",
      schools.map((x) => x.id)
    ),
  "clear schools"
);
await must(db.from("quiz_runs").delete().like("run_key", "school-seed-%"), "clear runs");
await must(db.from("exam_sittings").delete().in("student_id", clerks), "clear sittings");
await must(db.from("student_skill72_levels").delete().in("student_id", clerks), "clear levels");
await must(db.from("plan_grants").delete().in("user_id", clerks), "clear plans");
await must(db.from("users").delete().in("clerk_id", clerks), "clear people");
await insert(
  "users",
  people.map((p) => ({ ...p, sat_test_date: day(80) }))
);
await insert("schools", schools);
await insert("school_members", members);
await insert(
  "school_classes",
  classes.map((c) => c.row)
);
await insert(
  "school_seats",
  classes.flatMap((c, k) =>
    c.roster.map((s, i) => ({
      id: id(7, k * 100 + i + 1),
      school_id: c.row.school_id,
      class_id: c.row.id,
      student_user_id: s.id,
      joined_at: ago(profile.get(s.id) === "new" ? 1 : 58, i),
    }))
  )
);
await insert("school_seats", [
  {
    id: id(7, 9999),
    school_id: RIVERTON,
    class_id: P2.row.id,
    student_user_id: left[0].id,
    joined_at: ago(58),
    removed_at: ago(3),
    removed_by_user_id: tom.id,
  },
]);
await insert("school_assignments", work);
await insert("school_invites", [
  {
    id: id(8, 1),
    school_id: RIVERTON,
    email: "lucia.ferro@school.example.invalid",
    role: "teacher",
    invited_by_user_id: carmen.id,
    created_at: ago(2),
  },
]);
await insert(
  "plan_grants",
  classes.flatMap((c) =>
    c.roster.map((s) => ({
      user_id: s.clerk_id,
      plan_id: "practice",
      source: "school",
      source_ref: c.row.school_id,
      expires_at: new Date(now + 214 * DAY).toISOString(),
    }))
  )
);
await insert("quiz_runs", runs);
await insert("quiz_run_responses", responses);
await insert("exam_sittings", sittings);
await insert("student_skill72_levels", levels);
console.log(
  `${schools.length} schools, ${classes.length} classes, ${people.length} people, ${runs.length} sets, ${responses.length} answers, ${sittings.length} tests`
);
