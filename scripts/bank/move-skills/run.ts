/*
 * Moves the bank and the students from the old skill list to the new one (plan.ts says what, steps.ts
 * how). Run once, right after the site with the new list is published: the new site reads old ids too,
 * the old site does not know the new ones. Migration 20261225200000 must be in first.
 *
 *   npx tsx --conditions=react-server --env-file=.env.local scripts/bank/move-skills/run.ts \
 *     --list <move-79.json> --save <saved.json> [what to do]
 *
 *   (nothing)       look only: what would change. Writes the saved file if there is none, no row
 *   --apply         move: the students' rows, then the questions, in pieces with a rest between
 *   --undo          put every saved row back, unless it has changed since
 *   --stop-after N  stop after N pieces of questions, to rehearse a stop halfway
 *   --live          needed to write anywhere but a database on this computer. The live bank waits for the
 *                   founder's own yes, every time
 *
 * Prints counts and skill ids only, never a question, a name or a key.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadStoredLevels } from "@/lib/levels/server";
import { ENDED_SKILLS } from "@/lib/skills/ids72";
import { loadSkillLevels, startAnswerReads } from "@/lib/student/skill-levels-server";
import { createAdminClient } from "@/lib/supabase/server";
import type { LevelRow, MoveList, ReviewRow, Tag } from "./plan";
import {
  moveStudents,
  moveTags,
  planStudents,
  readTags,
  undoStudents,
  undoTags,
  type Pace,
  type Saved,
  type Store,
} from "./steps";

const args = process.argv.slice(2);
const has = (flag: string) => args.includes(flag);
const after = (flag: string) => (has(flag) ? args[args.indexOf(flag) + 1] : undefined);
const db = createAdminClient() as unknown as SupabaseClient;
const LEVELS = "student_skill72_levels";
const REVIEWS = "student_skill72_reviews";

/** A read or a write that failed stops everything. */
async function ok<T>(
  what: string,
  call: PromiseLike<{ data: T; error: { message: string } | null }>
) {
  const { data, error } = await call;
  if (error) throw new Error(`stopped at ${what}: ${error.message}`);
  return data;
}

/** The student ids in a table, a page at a time. */
async function idsIn(table: string): Promise<string[]> {
  const out = new Set<string>();
  for (let last = ""; ; ) {
    const rows = (await ok(
      table,
      db.from(table).select("student_id").gt("student_id", last).order("student_id").limit(1000)
    )) as { student_id: string }[];
    if (!rows.length) return [...out];
    for (const r of rows) out.add(r.student_id);
    last = rows[rows.length - 1].student_id;
  }
}

const store: Store = {
  tags: async (ids) =>
    (await ok(
      "the tags",
      db
        .from("question_skills72")
        .select("*")
        .in("question_id", [...ids])
    )) as Tag[],
  writeTags: async (rows) => {
    await ok(
      "a piece of questions",
      db.from("question_skills72").upsert([...rows], { onConflict: "question_id" })
    );
  },
  students: async () => {
    const tables = [
      LEVELS,
      REVIEWS,
      "student_skill_levels",
      "quiz_runs",
      "catalog_practice_sessions",
    ];
    return [...new Set((await Promise.all(tables.map(idsIn))).flat())].sort();
  },
  rows: async (student) => {
    const [levels, reviews] = await Promise.all([
      ok(
        "the levels",
        db.from(LEVELS).select("student_id, skill_id, level, sets").eq("student_id", student)
      ),
      ok("the reviews", db.from(REVIEWS).select("*").eq("student_id", student)),
    ]);
    return { levels: levels as LevelRow[], reviews: reviews as ReviewRow[] };
  },
  subLevels: async (student) => {
    // the site reads a failed read as no answers; here it has to stop the move
    const reads = startAnswerReads(student);
    await Promise.all([reads.practice, reads.runs, loadStoredLevels(student)]);
    return loadSkillLevels(student, undefined, reads);
  },
  write: async ({ levels, reviews }) => {
    if (levels.length)
      await ok(
        "the levels",
        db.from(LEVELS).upsert(
          levels.map(({ student_id, skill_id, level, sets }) => ({
            student_id,
            skill_id,
            level,
            sets,
          })),
          { onConflict: "student_id,skill_id" }
        )
      );
    if (reviews.length)
      await ok(
        "the reviews",
        db.from(REVIEWS).upsert([...reviews], { onConflict: "student_id,skill_id" })
      );
  },
  remove: async (student, gone) => {
    for (const [table, ids] of [
      [LEVELS, gone.levels],
      [REVIEWS, gone.reviews],
    ] as const)
      if (ids.length)
        await ok(
          `the old rows of ${table}`,
          db.from(table).delete().eq("student_id", student).in("skill_id", ids)
        );
  },
};

/** Where an ended id may still stand once the move is over. */
async function leftOver() {
  const ended = Object.keys(ENDED_SKILLS);
  const count = async (table: string, column: string, originalsOnly = false) => {
    let q = db.from(table).select("*", { count: "exact", head: true }).in(column, ended);
    if (originalsOnly) q = q.neq("decided_by", "generator");
    const { count: n, error } = await q;
    return [`${table}.${column}`, error ? "not read" : (n ?? 0)] as const;
  };
  return Promise.all([
    count("question_skills72", "skill_id", true),
    count(LEVELS, "skill_id"),
    count(REVIEWS, "skill_id"),
    count("tutor_homework", "target_id"),
    count("school_assignments", "target_id"),
    count("exam_pace_norms", "skill_id"),
    count("student_notes", "skill_id"),
  ]);
}

async function main() {
  const [listFile, saveFile] = [after("--list"), after("--save")];
  if (!listFile || !saveFile) throw new Error("needs --list <file> and --save <file>");
  const list = JSON.parse(readFileSync(listFile, "utf8")) as MoveList;
  const host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  const here = ["localhost", "127.0.0.1", "::1"].includes(host);
  const writing = has("--apply") || has("--undo");
  console.log(here ? "database: on this computer" : "database: LIVE");
  if (writing && !here && !has("--live"))
    throw new Error("this is the live database: nothing is written without --live");
  const stopAfter = after("--stop-after");
  const pace: Pace = {
    piece: 100,
    rest: here ? 50 : 3000,
    slow: 8000,
    stopAfter: stopAfter === undefined ? undefined : Number(stopAfter),
    say: (line) => console.log(line),
  };

  let saved: Saved;
  // written beside and then renamed, so a stop never leaves half a file
  const keep = () => {
    writeFileSync(`${saveFile}.new`, JSON.stringify(saved));
    renameSync(`${saveFile}.new`, saveFile);
  };
  if (existsSync(saveFile)) saved = JSON.parse(readFileSync(saveFile, "utf8")) as Saved;
  else {
    if (has("--undo")) throw new Error("there is no saved file to put back");
    const ids = list.moves.map((m) => m.id);
    saved = { tags: await readTags(store, ids, pace), students: await planStudents(store, list) };
    keep();
  }
  const students = saved.students ?? [];
  console.log(
    `${students.length} students with a row to change: ` +
      `${students.reduce((n, s) => n + s.plan.levels.length, 0)} levels, ` +
      `${students.reduce((n, s) => n + s.plan.reviews.length, 0)} reviews`
  );
  if (has("--undo")) {
    // questions first: the students' old rows are then right for the old site
    const whole = await undoTags(store, saved, pace);
    if (whole) await undoStudents(store, students, keep);
    console.log(whole ? "put back" : "not finished");
  } else if (has("--apply")) {
    await moveStudents(store, students, keep);
    const whole = await moveTags(store, list, saved, pace);
    console.log(whole ? "moved" : "not finished");
    if (whole)
      for (const [where, n] of await leftOver()) console.log(`  ended ids in ${where}: ${n}`);
  } else console.log("looked only: no row was changed");
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
