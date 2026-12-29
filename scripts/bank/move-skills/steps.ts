/*
 * The move's steps, over any store: run.ts gives them the database, tests/unit/move-skills.test.ts a
 * made-up one. Every row is saved before the first is written; every step can stop anywhere and be run
 * again; the way back puts each saved row where it was, and leaves alone what has changed since.
 */
import {
  planStudent,
  planTags,
  tagsBack,
  type LevelRow,
  type MoveList,
  type ReviewRow,
  type StudentPlan,
  type Tag,
} from "./plan";
import type { OwnLevels } from "@/lib/skills/own-levels";

type Rows = { levels: LevelRow[]; reviews: ReviewRow[] };
export type SavedStudent = Rows & { student: string; plan: StudentPlan; done: boolean };
export interface Saved {
  tags: Tag[];
  students: SavedStudent[] | null;
}

export interface Store {
  tags(ids: readonly string[]): Promise<Tag[]>;
  /** One statement: every row or none. */
  writeTags(rows: readonly Tag[]): Promise<void>;
  students(): Promise<string[]>;
  rows(student: string): Promise<Rows>;
  ownLevels(student: string): Promise<OwnLevels>;
  write(rows: Rows): Promise<void>;
  remove(student: string, gone: StudentPlan["gone"]): Promise<void>;
}

export interface Pace {
  /** Questions to a piece, and to a read. */
  piece: number;
  /** Rest between pieces, in ms. */
  rest: number;
  /** A piece slower than this many ms ends the run: the database is busy. */
  slow: number;
  /** Stop after this many pieces (to rehearse a stop halfway). */
  stopAfter?: number;
  say: (line: string) => void;
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pieces = <T>(all: readonly T[], size: number) =>
  Array.from({ length: Math.ceil(all.length / size) }, (_, i) =>
    all.slice(i * size, (i + 1) * size)
  );

export async function readTags(store: Store, ids: readonly string[], pace: Pace) {
  const out: Tag[] = [];
  for (const part of pieces(ids, pace.piece)) out.push(...(await store.tags(part)));
  return out;
}

/** Writes in pieces, resting between them. True when all are written. */
async function writeAll(store: Store, rows: readonly Tag[], pace: Pace): Promise<boolean> {
  const parts = pieces(rows, pace.piece);
  for (const [i, part] of parts.entries()) {
    if (pace.stopAfter !== undefined && i >= pace.stopAfter) {
      pace.say(`stopped after ${i} pieces, as asked; run it again to go on`);
      return false;
    }
    const began = Date.now();
    await store.writeTags(part);
    const took = Date.now() - began;
    pace.say(`piece ${i + 1} of ${parts.length}: ${part.length} questions, ${took} ms`);
    if (i === parts.length - 1) break;
    if (took > pace.slow) {
      pace.say("stopped: the database is slow; run it again later to go on");
      return false;
    }
    await wait(pace.rest);
  }
  return true;
}

/** The questions. Needs every row still to move to be in the saved file already. */
export async function moveTags(store: Store, list: MoveList, saved: Saved, pace: Pace) {
  const ids = list.moves.map((m) => m.id);
  const { todo, done, strange } = planTags(list, await readTags(store, ids, pace));
  pace.say(`${ids.length} questions: ${todo.length} to move, ${done} moved already`);
  if (strange.length) throw new Error(`stopped: filed elsewhere than expected: ${strange}`);
  const kept = new Set(saved.tags.map((t) => t.question_id));
  if (todo.some((t) => !kept.has(t.question_id)))
    throw new Error("stopped: a question to move is not in the saved file");
  return writeAll(store, todo, pace);
}

export async function undoTags(store: Store, saved: Saved, pace: Pace) {
  const now = await readTags(
    store,
    saved.tags.map((t) => t.question_id),
    pace
  );
  const back = tagsBack(saved.tags, now);
  pace.say(`${saved.tags.length} saved: ${back.length} to put back; the rest stand as they were`);
  return writeAll(store, back, pace);
}

/** Every student's rows as they are, with what each becomes. Reads only. */
export async function planStudents(store: Store, list: MoveList): Promise<SavedStudent[]> {
  const out: SavedStudent[] = [];
  for (const student of await store.students()) {
    const [rows, own] = await Promise.all([store.rows(student), store.ownLevels(student)]);
    const plan = planStudent(student, rows.levels, rows.reviews, own, list);
    if (plan.levels.length || plan.reviews.length)
      out.push({ student, ...rows, plan, done: false });
  }
  return out;
}

/** The new rows first, then the ended ones away: a stop between the two still reads right. */
export async function moveStudents(store: Store, all: SavedStudent[], keep: () => void) {
  for (const s of all) {
    if (s.done) continue;
    await store.write(s.plan);
    await store.remove(s.student, s.plan.gone);
    s.done = true;
    keep();
  }
}

export async function undoStudents(store: Store, all: SavedStudent[], keep: () => void) {
  for (const s of all) {
    const now = await store.rows(s.student);
    const same = (a: LevelRow | undefined, b: LevelRow) =>
      a?.level === b.level && a.sets === b.sets && a.at_risk === b.at_risk;
    const level = (rows: LevelRow[], id: string) => rows.find((r) => r.skill_id === id);
    const review = (rows: ReviewRow[], id: string) => rows.find((r) => r.skill_id === id);
    // rows the student has not moved since
    const levels = s.plan.levels.filter((r) => same(level(now.levels, r.skill_id), r));
    const reviews = s.plan.reviews.filter((r) => {
      const n = review(now.reviews, r.skill_id);
      return n?.step === r.step && n.due_on === r.due_on;
    });
    const back = new Set([...levels, ...reviews].map((r) => r.skill_id));
    const was = {
      levels: s.levels.filter(
        (r) =>
          s.plan.gone.levels.includes(r.skill_id) || levels.some((l) => l.skill_id === r.skill_id)
      ),
      reviews: s.reviews.filter(
        (r) =>
          s.plan.gone.reviews.includes(r.skill_id) || reviews.some((l) => l.skill_id === r.skill_id)
      ),
    };
    await store.write(was);
    const added = (rows: { skill_id: string }[], before: { skill_id: string }[]) =>
      rows
        .map((r) => r.skill_id)
        .filter((id) => back.has(id) && !before.some((b) => b.skill_id === id));
    await store.remove(s.student, {
      levels: added(levels, s.levels),
      reviews: added(reviews, s.reviews),
    });
    s.done = false;
    keep();
  }
}
