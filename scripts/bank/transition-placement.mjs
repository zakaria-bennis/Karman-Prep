// Moves the transition placement questions to their own skill, "rw-transition-placement" (founder,
// 2026-12-25). It changes only which skill a question is filed under (question_skills72): no question,
// answer, exam or student record is touched. Questions are named by ID alone; this repository is public.
//
// It writes to the LIVE bank, so --apply and --undo wait for the founder's go-ahead. Migration
// 20261225180000 must be in first, and the site should be deployed right after.
//
//   node scripts/bank/transition-placement.mjs                        look only (the default)
//   node scripts/bank/transition-placement.mjs --apply --save <file>  save today's rows, then move
//   node scripts/bank/transition-placement.mjs --undo <file>          put the saved rows back exactly
//   add --found to include the four questions found on 2026-12-25 that are not in the first list
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { db } from "./db.mjs";

const SKILL = "rw-transition-placement";
const RUN = "transition-placement-2026-12-25";

/** The 33 the founder's way was written for, by the skill each is filed under today. */
const FIRST = {
  "rw-colons-and-dashes": [
    "0f52e720-ca1b-43a7-91c0-b4ebd5f4da4b",
    "1007a80b-93b1-4e7e-ba97-db998841f16c",
    "293ce98a-3504-4812-a784-f4c4b1754515",
    "4282c8df-6462-4a24-951a-2930d999ebd2",
    "5f060b2d-795d-42a7-95b5-fa1c684d05fe",
    "7687b222-aa4d-4873-8113-0d80cf8663f1",
    "b2f60d6f-cbd6-44e6-b776-322fac0e6902",
    "bb584fae-9938-4000-af67-466768502303",
  ],
  "rw-essential-and-extra-details": [
    "1f8bacec-449d-4438-9495-b7f268d4c4b1",
    "30b73faa-10bd-44a9-813e-8942f2c939f4",
    "636ea057-4ded-41d1-a654-1816d07c31ab",
    "abaeffaa-2af5-4148-aca7-82445d143762",
  ],
  "rw-linking-clauses": [
    "72b5f885-4df2-4366-94ba-011e6c1c0e3b",
    "76bdae57-aa12-42a2-9ee4-b95da50cc878",
    "e529fc0d-bbe5-4d53-bc66-cf1addf2f9c9",
  ],
  "rw-sentence-boundaries": [
    "1a72397d-50da-483a-b929-bfb1b605994b",
    "1d218ab6-c6b9-4ab3-9f1d-1b1bb6fa399f",
    "1e5ec26c-b18d-4001-925a-f092404c778a",
    "2e0cc76c-ba68-4181-8dca-cc6257dee33f",
    "313e1d30-5fdd-41ce-a995-0f46ff769cfd",
    "3164c32a-e8a7-416e-bbba-d8b4e18b8ad4",
    "442d9d33-e678-421f-a0a5-2502f843ea5e",
    "5be451c9-4822-49a6-9c18-36ccd91bc908",
    "6a14dc1e-a9db-4451-a487-394fccd1652a",
    "81d1dde0-99c7-4744-a3e9-d331b8664ffb",
    "8d92a4c8-abed-4cf8-bed2-b3de2c302dbc",
    "939dc8d4-243a-434c-a88e-37c5b3185801",
    "9f66e670-5e9d-4401-bd81-68058dfa6f71",
    "affd8321-9a88-4191-b968-eb13275ba2fc",
    "b321348d-4c94-4398-b5b9-c0365eef315b",
    "c594d092-c9c9-4be8-a510-ef8b9c00e181",
    "dc012e6b-0b42-4a05-984d-f6091f4392bb",
    "f0dcb515-b8de-42c5-965c-b64f3b4bee06",
  ],
};
/** Four live originals of the same kind (the transitions "for one" and "on the contrary"). */
const FOUND = {
  "rw-sentence-boundaries": [
    "49a9039d-1308-4184-b58a-bbee6105ed57",
    "59393ed9-562a-4b04-bda5-95c92c90aea5",
    "8cf9fe23-2053-48c0-8767-aef78fee655a",
    "ac571d15-1f93-4765-8f04-b350d10d5dac",
  ],
};

const args = process.argv.slice(2);
const after = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
const known = new Set(["--apply", "--undo", "--save", "--found"]);
const odd = args.find((a, i) => !known.has(a) && !["--undo", "--save"].includes(args[i - 1]));
if (odd) throw new Error(`unknown argument ${odd}`);

const read = async (table, columns, key, ids) => {
  const { data, error } = await db.from(table).select(columns).in(key, ids);
  if (error) throw new Error(`${table}: ${error.message}`);
  return data;
};
const write = async (rows) => {
  // one statement: every row or none
  const { error } = await db.from("question_skills72").upsert(rows, { onConflict: "question_id" });
  if (error) throw new Error(`nothing was changed: ${error.message}`);
};
const tally = (list) =>
  Object.entries(list.reduce((n, k) => ({ ...n, [k]: (n[k] ?? 0) + 1 }), {}))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, n]) => `${k}: ${n}`)
    .join(", ");

async function undo(file) {
  const saved = JSON.parse(readFileSync(resolve(file), "utf8"));
  const now = await read(
    "question_skills72",
    "question_id, run",
    "question_id",
    saved.map((r) => r.question_id)
  );
  const ours = new Set(now.filter((r) => r.run === RUN).map((r) => r.question_id));
  const back = saved.filter((r) => ours.has(r.question_id));
  if (back.length) await write(back);
  console.log(`put back ${back.length} of ${saved.length}; the rest were not moved by this script`);
}

async function move() {
  const from = new Map();
  for (const group of args.includes("--found") ? [FIRST, FOUND] : [FIRST])
    for (const [skill, ids] of Object.entries(group)) for (const id of ids) from.set(id, skill);
  const ids = [...from.keys()];
  const [rows, questions] = await Promise.all([
    read("question_skills72", "*", "question_id", ids),
    read("quiz_questions", "id, is_live, pool, difficulty_level", "id", ids),
  ]);
  const done = rows.filter((r) => r.skill_id === SKILL);
  const todo = rows.filter((r) => r.skill_id === from.get(r.question_id));
  const strange = ids.filter(
    (id) =>
      ![...done, ...todo].some((r) => r.question_id === id) || !questions.some((q) => q.id === id)
  );
  console.log(`${ids.length} questions: ${todo.length} to move, ${done.length} already moved`);
  console.log(`filed today under  ${tally(rows.map((r) => r.skill_id))}`);
  const by = (label, list) =>
    console.log(
      `${label} ${list.length}  ${tally(list.map((q) => `level ${q.difficulty_level}`))}`
    );
  by(
    "live practice     ",
    questions.filter((q) => q.is_live && q.pool !== "test")
  );
  by(
    "held for exams    ",
    questions.filter((q) => q.is_live && q.pool === "test")
  );
  by(
    "not live          ",
    questions.filter((q) => !q.is_live)
  );
  if (strange.length)
    throw new Error(`stopped: filed somewhere else than expected: ${strange.join(", ")}`);
  if (!args.includes("--apply")) return console.log("looked only; nothing was changed");

  const file = after("--save");
  if (!file) throw new Error("--apply needs --save <file> for the rows as they are today");
  if (!todo.length) return console.log("nothing left to move");
  if (existsSync(resolve(file))) throw new Error(`${file} already exists; name a new file`);
  writeFileSync(resolve(file), JSON.stringify(todo, null, 2));
  // the two classifiers' choices stay on the row; this decision is the judge's
  await write(
    todo.map((r) => ({
      ...r,
      skill_id: SKILL,
      judge: SKILL,
      decided_by: "judged",
      confidence: 1,
      poor_fit: false,
      reason: "Transition placement became a skill of its own (founder, 2026-12-25).",
      run: RUN,
      tagged_at: new Date().toISOString(),
    }))
  );
  const { count, error } = await db
    .from("question_skills72")
    .select("*", { count: "exact", head: true })
    .eq("skill_id", SKILL);
  if (error) throw new Error(error.message);
  console.log(`moved ${todo.length}; ${SKILL} now has ${count}. Undo with --undo ${file}`);
}

const undoFile = after("--undo");
if (args.includes("--undo")) {
  if (!undoFile || args.includes("--apply")) throw new Error("usage: --undo <file>, on its own");
  await undo(undoFile);
} else await move();
