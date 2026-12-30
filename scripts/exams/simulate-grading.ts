/*
 * Read only. Simulated students sit the stored exams through the real grading code (chooseRoute and
 * buildResult, src/lib/exams/result.ts), to see whether the scores make sense (founder, 2026-12-18:
 * "simulate the taking of several different tests with several different scores").
 *
 *   npx tsx --env-file=.env.local scripts/exams/simulate-grading.ts [form ...]     (default 99 1 2)
 *   ... --rows <forms.json>   sit a build that is not stored yet (the rows build-forms.ts writes to
 *                             scripts/exams/out/forms.json in report-only mode)
 *
 * What it can and cannot show. A simulated student answers each question right with the chance the
 * scoring model itself gives it (from Karman's 1 to 7 rating), so "a 500 student scores about 500" shows
 * the grading is consistent with its own model and how much one sitting wobbles. It is not proof
 * against the real SAT: for that see compare-bluebook.ts (published Bluebook results). The fixed
 * patterns (blank, all right, one miss, guessing) need no model and are checked as they are.
 *
 * Prints counts and scores only, never a question.
 */
import { readFileSync } from "node:fs";
import { formItemsFrom } from "@/lib/exams/form-items";
import { scoredAs } from "@/lib/exams/learning-hold";
import { loadExamQuestions } from "@/lib/exams/questions";
import type { FormItemRow } from "@/lib/exams/rebuild";
import { buildResult, chooseRoute, type ExamResult, type GradedAnswer } from "@/lib/exams/result";
import type { ExamSection, ModuleKey } from "@/lib/exams/plan";
import { loadForm, skill72Tags } from "@/lib/exams/store";
import { pCorrect } from "@/lib/sat-engine/irt";
import { paramsOf, type EngineItem } from "@/lib/sat-engine/params";
import { thetaForScale } from "@/lib/sat-engine/scale";
import { rng } from "@/lib/sat-engine/simulate";

type Q = { id: string; item: EngineItem; trial: boolean; skill72: string | null };
type FormQs = Record<ExamSection, Record<"module1" | "easier" | "harder", Q[]>>;
/** Says whether a question is answered right. */
type Student = (q: Q, section: ExamSection) => boolean;

const SECTIONS = ["reading", "math"] as const;
const KEYS: Record<ExamSection, [ModuleKey, ModuleKey]> = {
  reading: ["rw1", "rw2"],
  math: ["m1", "m2"],
};
const NAME: Record<ExamSection, string> = { reading: "Reading and Writing", math: "Math" };

function sit(form: number, qs: FormQs, student: Student): ExamResult {
  const answers: GradedAnswer[] = [];
  const routes = {} as { reading: "harder" | "easier"; math: "harder" | "easier" };
  for (const section of SECTIONS) {
    const grade = (list: Q[], module: ModuleKey): GradedAnswer[] =>
      list.map((q) => ({
        module,
        item: q.item,
        correct: student(q, section),
        trial: q.trial,
        answered: true,
        seconds: 60,
        skill72: q.skill72,
      }));
    const first = grade(qs[section].module1, KEYS[section][0]);
    routes[section] = chooseRoute(section, first);
    answers.push(...first, ...grade(qs[section][routes[section]], KEYS[section][1]));
  }
  return buildResult({
    form,
    answers,
    routes,
    minutes: { rw1: 32, rw2: 32, m1: 35, m2: 35 },
    previousTotal: null,
    others: [],
    completedAt: new Date("2026-12-18T12:00:00Z"),
    now: new Date("2026-12-18T12:00:00Z"),
    norms: new Map(),
  });
}

const pct = (xs: number[], p: number) =>
  [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) * p)];
const mean = (xs: number[]) => xs.reduce((n, x) => n + x, 0) / xs.length;
const pad = (x: string | number, n: number) => String(x).padStart(n);

const rowsFile = process.argv.includes("--rows")
  ? process.argv[process.argv.indexOf("--rows") + 1]
  : null;
const fileRows = rowsFile ? (JSON.parse(readFileSync(rowsFile, "utf8")) as FormItemRow[]) : null;

async function load(form: number): Promise<FormQs | null> {
  const mine = fileRows?.filter((row) => row.form === form);
  const record = mine
    ? mine.length
      ? { items: formItemsFrom(mine) }
      : null
    : await loadForm(form);
  if (!record) return null;
  const ids = SECTIONS.flatMap((s) =>
    (["module1", "easier", "harder"] as const).flatMap((m) => record.items[s][m].questionIds)
  );
  const [questions, tags] = await Promise.all([loadExamQuestions(ids), skill72Tags(ids)]);
  const out = {} as FormQs;
  for (const s of SECTIONS) {
    out[s] = {} as FormQs[ExamSection];
    for (const m of ["module1", "easier", "harder"] as const) {
      const { questionIds, trialIds } = record.items[s][m];
      out[s][m] = questionIds.flatMap((id) => {
        const q = questions.get(id);
        return q
          ? [
              {
                id,
                item: scoredAs(form, q.engine),
                trial: trialIds.includes(id),
                skill72: tags.get(id) ?? null,
              },
            ]
          : [];
      });
    }
  }
  return out;
}

function report(form: number, qs: FormQs) {
  console.log(
    `\n==================== Exam ${form === 99 ? "99 (placement)" : form} ====================`
  );
  console.log("Ratings (1 easiest to 7 hardest) of the questions in each module:");
  for (const s of SECTIONS)
    for (const m of ["module1", "easier", "harder"] as const) {
      const counts = [1, 2, 3, 4, 5, 6, 7].map(
        (d) => qs[s][m].filter((q) => Math.round(q.item.difficulty) === d).length
      );
      const typed = qs[s][m].filter((q) => q.item.format === "student-produced").length;
      console.log(
        `  ${NAME[s].padEnd(19)} ${m.padEnd(8)} ${counts.map((c) => pad(c, 2)).join(" ")}   (${qs[s][m].length} questions${typed ? `, ${typed} typed` : ""})`
      );
    }

  // ---- fixed patterns: no model needed
  const hardness = (q: Q) => paramsOf(q.item).b;
  const all = (s: ExamSection) => [...qs[s].module1, ...qs[s].easier, ...qs[s].harder];
  const line = (label: string, r: ExamResult) =>
    console.log(
      `  ${label.padEnd(46)} RW ${pad(r.reading.score, 3)} (${pad(r.reading.right, 2)}/${r.reading.scored} right, ${r.reading.route})   Math ${pad(r.math.score, 3)} (${pad(r.math.right, 2)}/${r.math.scored} right, ${r.math.route})   total ${r.total}`
    );
  console.log("\nFixed answer patterns:");
  line(
    "Blank exam",
    sit(form, qs, () => false)
  );
  line(
    "Every answer right",
    sit(form, qs, () => true)
  );
  for (const k of [1, 3, 6, 10, 15, 20]) {
    const missed = (s: ExamSection, hardest: boolean) =>
      new Set(
        [...qs[s].module1, ...qs[s].harder]
          .filter((q) => !q.trial)
          .sort((a, b) => (hardest ? hardness(b) - hardness(a) : hardness(a) - hardness(b)))
          .slice(0, k)
          .map((q) => q.id)
      );
    const hard = { reading: missed("reading", true), math: missed("math", true) };
    const easy = { reading: missed("reading", false), math: missed("math", false) };
    line(
      `Misses only the ${k} hardest in each section`,
      sit(form, qs, (q, s) => !hard[s].has(q.id))
    );
    line(
      `Misses only the ${k} easiest in each section`,
      sit(form, qs, (q, s) => !easy[s].has(q.id))
    );
  }
  const easiestHalf = (s: ExamSection) => {
    const sorted = all(s)
      .map(hardness)
      .sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  };
  const half = { reading: easiestHalf("reading"), math: easiestHalf("math") };
  line(
    "Right on the easier half, wrong on the rest",
    sit(form, qs, (q, s) => hardness(q) < half[s])
  );

  // ---- guessing: one in four on multiple choice, never on a typed answer
  const random = rng(form * 7919 + 1);
  const guess: Student = (q) => q.item.format === "multiple-choice" && random() < 0.25;
  const guesses = Array.from({ length: 400 }, () => sit(form, qs, guess));
  console.log(
    "\n400 students who guess every question (1 in 4 on multiple choice, typed answers wrong):"
  );
  for (const s of SECTIONS) {
    const scores = guesses.map((r) => r[s].score);
    console.log(
      `  ${NAME[s].padEnd(19)} average ${Math.round(mean(scores))}, middle ${pct(scores, 0.5)}, 9 in 10 under ${pct(scores, 0.9)}, highest ${Math.max(...scores)}; ${Math.round(100 * mean(scores.map((x) => Number(x >= 400))))}% scored 400 or more`
    );
  }

  // ---- model students of a known level
  console.log(
    "\nStudents of a known level, 300 sittings each (answers drawn from the scoring model's own chances):"
  );
  console.log(
    "  true level   section               average   8 in 10 between   went harder   right"
  );
  for (const s of SECTIONS)
    for (const level of [250, 350, 450, 550, 650, 750]) {
      const theta = thetaForScale(s, level);
      const model: Student = (q, section) =>
        section === s ? random() < pCorrect(paramsOf(q.item), theta) : false;
      const runs = Array.from({ length: 300 }, () => sit(form, qs, model));
      const scores = runs.map((r) => r[s].score);
      // Reinforce must add up: a section's skills cost its gap to 800 (to within rounding and untagged questions)
      const gaps = runs.map((r) => {
        const prefix = s === "math" ? "m-" : "rw-";
        const points = r.reinforce
          .filter((x) => x.skillId.startsWith(prefix))
          .reduce((n, x) => n + x.points, 0);
        return Math.abs(points - (800 - r[s].score));
      });
      console.log(
        `  ${pad(level, 6)}       ${NAME[s].padEnd(19)}   ${pad(Math.round(mean(scores)), 5)}     ${pad(pct(scores, 0.1), 3)} to ${pad(pct(scores, 0.9), 3)}        ${pad(Math.round(100 * mean(runs.map((r) => Number(r[s].route === "harder")))), 3)}%       ${pad(Math.round(mean(runs.map((r) => r[s].right))), 2)}/${runs[0][s].scored}     Reinforce off by at most ${Math.max(...gaps)}`
      );
    }

  // ---- more right answers never lowers the score
  for (const s of SECTIONS) {
    for (const route of ["easier", "harder"] as const) {
      const list = [...qs[s].module1, ...qs[s][route]]
        .filter((q) => !q.trial)
        .sort((a, b) => hardness(a) - hardness(b));
      const right = new Set<string>();
      let before = 0;
      let drops = 0;
      const steps: string[] = [];
      list.forEach((q, i) => {
        right.add(q.id);
        const answers: GradedAnswer[] = list.map((x) => ({
          module: "m1",
          item: x.item,
          correct: right.has(x.id),
          trial: false,
          answered: true,
          seconds: 60,
          skill72: x.skill72,
        }));
        // scored as one section on this route, whatever the routing would have said
        const r = buildResult({
          form,
          answers: answers.map((a) => ({ ...a, module: s === "math" ? "m1" : "rw1" })),
          routes: { reading: route, math: route },
          minutes: { rw1: 0, rw2: 0, m1: 0, m2: 0 },
          previousTotal: null,
          others: [],
          completedAt: new Date(0),
          now: new Date(0),
          norms: new Map(),
        });
        const score = r[s].score;
        if (score < before) drops++;
        before = score;
        if ((i + 1) % 5 === 0 || i === list.length - 1) steps.push(`${i + 1}:${score}`);
      });
      console.log(
        `\n${NAME[s]}, Module 1 + ${route} Module 2, easiest questions right first (right answers:score)${drops ? `  ${drops} DROPS` : ""}\n  ${steps.join("  ")}`
      );
    }
  }
}

async function main() {
  const forms = process.argv
    .slice(2)
    .filter((arg) => arg !== rowsFile)
    .map(Number)
    .filter(Boolean);
  for (const form of forms.length ? forms : [99, 1, 2]) {
    const qs = await load(form);
    if (!qs) console.log(`Exam ${form}: not stored`);
    else report(form, qs);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
