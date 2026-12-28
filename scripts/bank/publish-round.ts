/*
 * Puts finished explanations AND the repairs of their questions into the question bank, a question at a
 * time, so that every live question stays served. DRY unless told otherwise: without --write it only
 * reads and says what it would do, for at most 300 questions at a time. Each batch needs the founder's
 * own yes first.
 *
 *   npx tsx scripts/bank/publish-round.ts <explanations folder> [--sets "dec-*,old-001-rw"] [--part 1/6]
 *       [--ids a,b | --ids-file f] [--reseal] [--out report.json]
 *   ... --write --batch <name> --ids-file f --backup <new folder> --live-commit <commit the site runs>
 *   npx tsx scripts/bank/publish-round.ts --undo <backup folder>
 *   ... --write --batch <name> --ids-file <backup folder>/ids.txt --live-commit <commit>
 *
 * --reseal, with a list of questions: their text was changed after the approval, so the seal does not
 * hold and nobody is given them. Only for questions that were solved again as they stand now.
 *
 * What goes in and what is left alone: publish-round-core.ts. The order of the writes and why:
 * publish-round-write.ts. The sets, the command line and the backup: publish-round-files.ts. The bank and
 * the last check (still given to students?): publish-round-bank.ts.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  planQuestion,
  type Live,
  type Move,
  type Planned,
  type Skipped,
} from "./publish-round-core";
import {
  BACKUP_FILE,
  MOST,
  backwards,
  parseArgs,
  readBackup,
  readSet,
  readySets,
  type Backup,
  type Options,
} from "./publish-round-files";
import { bankStore, connect, readLive, servedNow } from "./publish-round-bank";
import { move } from "./publish-round-write";

/** After this many questions the app is asked whether it still gives them to students. */
const STRETCH = 25;
/** What decides the seal, and what shows an explanation in parts. The site must run the very same. */
const SEALING = [
  "src/lib/student-quiz-payload.ts",
  "src/lib/question-bank/catalog-question-scope.ts",
  "src/lib/question-bank/numeric-answer-set.ts",
  "src/lib/question-bank/reviewed-passage.ts",
  "scripts/pdf-pipeline/reviewed-input-hash.ts",
];
const GUIDE_READER = "src/lib/explanations/guide.ts";

/** A seal made by other code than the site's would take every written question away from students. */
function sameSealAsSite(commit: string): void {
  const git = (...a: string[]) => execFileSync("git", a, { encoding: "utf8" }).trim();
  const differs = git("diff", "--name-only", commit, "--", ...SEALING);
  if (differs)
    throw new Error(
      `the site at ${commit} seals questions with other code (${differs.replaceAll("\n", ", ")}): deploy first`
    );
  if (!git("ls-tree", "--name-only", commit, GUIDE_READER))
    throw new Error(`the site at ${commit} cannot show an explanation in parts: deploy first`);
}

const tally = (words: string[]) =>
  Object.entries(
    words.reduce<Record<string, number>>((n, w) => ({ ...n, [w]: (n[w] ?? 0) + 1 }), {})
  ).sort((a, b) => b[1] - a[1]);

let stopping = false;
/** While writing, a wish to stop waits for the question in hand: none is left half written. */
function stopGently(): void {
  for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"] as const)
    process.on(signal, () => {
      stopping = true;
      console.log("stopping after the question in hand");
    });
}

/** A bank that answers slowly is no bank to write to: a question could be left half written. */
async function answersQuickly(db: ReturnType<typeof connect>): Promise<void> {
  const from = Date.now();
  const { error } = await db.from("quiz_questions").select("id").limit(1);
  const took = Date.now() - from;
  if (error || took > 3000)
    throw new Error(`the bank is slow or silent (${took} ms): stopped, try later`);
}

/** Moves the questions one by one; every STRETCH of them, and at the end, looks whether each one that was
 *  given to students before still is. Stops at the first that is not. */
async function carryOut(
  db: ReturnType<typeof connect>,
  moves: Move[],
  dir: string,
  partly: boolean
): Promise<void> {
  await answersQuickly(db);
  stopGently();
  const store = bankStore(db);
  const ids = moves.map((m) => m.id);
  const before = await servedNow(await readLive(db, ids));
  const journal = join(dir, partly ? "undo.jsonl" : "journal.jsonl");
  const note = (line: object) =>
    appendFileSync(journal, `${JSON.stringify({ at: new Date().toISOString(), ...line })}\n`);
  note({ served_before: [...before] });
  const outcomes: string[] = [];
  for (let i = 0; i < moves.length && !stopping; i += STRETCH) {
    await answersQuickly(db);
    const stretch: string[] = [];
    let broken: string | null = null;
    for (const m of moves.slice(i, i + STRETCH)) {
      if (stopping || broken) break;
      note({ id: m.id, state: "started" });
      const done = await move(store, m, { partly });
      note({ id: m.id, ...done });
      console.log(m.id.slice(0, 8), done.state, done.why);
      outcomes.push(done.state);
      stretch.push(m.id);
      if (done.state === "broken") broken = m.id;
    }
    const now = await servedNow(await readLive(db, stretch));
    const lost = stretch.filter(
      (id) => before.has(id) && !now.has(id) && !(partly && moves.find((m) => m.id === id)?.stale)
    );
    if (lost.length) note({ lost });
    if (lost.length || broken)
      throw new Error(
        `STOPPED. ${lost.length ? `No longer given to students: ${lost.join(" ")}. ` : ""}${
          broken ? `Half written: ${broken}. ` : ""
        }Take the batch back: npx tsx scripts/bank/publish-round.ts --undo ${dir}`
      );
  }
  console.log(JSON.stringify(Object.fromEntries(tally(outcomes))));
  if (stopping) console.log("stopped early: the rest of the batch was not touched");
  console.log(`given to students before and still: ${ids.filter((id) => before.has(id)).length}`);
}

function wanted<T extends { id: string }>(all: T[], ids: string[] | undefined): T[] {
  if (!ids) return all;
  const found = all.filter((x) => ids.includes(x.id));
  const missing = ids.filter((id) => !found.some((x) => x.id === id));
  if (missing.length) throw new Error(`in no finished set (or backup) named: ${missing.join(" ")}`);
  return found;
}

async function undo(o: Options): Promise<void> {
  const dir = o.undo!;
  const saved = readBackup(dir);
  if (o.write && o.batch !== saved.batch)
    throw new Error(`this folder is the backup of "${saved.batch}", not of "${o.batch}"`);
  const moves = wanted(
    saved.questions.map((q) => backwards(q.move)),
    o.ids
  );
  console.log(`${saved.batch}, written ${saved.at}: ${moves.length} questions to take back`);
  if (!o.write) return console.log("dry run: nothing written");
  sameSealAsSite(o.liveCommit!);
  await carryOut(connect(), moves, dir, true);
}

/** Where a question stands today, for the report. */
function place(live: Live | undefined): string {
  if (!live) return "not in the bank";
  if (live.row.is_live !== true) return "hidden";
  return live.row.pool === "practice" ? "live, practice" : `live, ${String(live.row.pool)}`;
}

async function publish(o: Options): Promise<void> {
  const folder = o.folder!;
  let sets = readySets(folder, o.sets);
  if (o.part) {
    const [n, of] = o.part;
    sets = sets.filter((_, i) => i % of === n - 1);
  }
  const items = wanted(
    sets.flatMap((s) => readSet(folder, s)),
    o.ids
  );
  if (items.length > MOST)
    throw new Error(
      `${items.length} questions: at most ${MOST} at a time, also for a dry run (--sets, --part, --ids)`
    );
  const db = connect();
  await answersQuickly(db);
  const live = await readLive(
    db,
    items.map((i) => i.id)
  );
  const at = new Date().toISOString();
  const results: (Planned | Skipped)[] = items.map((item) =>
    planQuestion(item, live.get(item.id) ?? null, o.batch ?? "dry", at, o.reseal)
  );
  const plans = results.filter((r) => r.outcome === "write");
  const skipped = results.filter((r) => r.outcome === "skip");
  const column = [...live.values()].every((l) => "explanation_parts" in l.row);
  console.log(`${sets.length} sets, ${items.length} questions, ${plans.length} to write`);
  for (const [reason, n] of tally(skipped.map((s) => s.reason)))
    console.log(`  left: ${n} ${reason}`);
  if (!column) console.log("THE BANK HAS NO COLUMN explanation_parts YET: nothing can be written");

  if (!o.write) {
    const served = await servedNow(live);
    if (o.out)
      writeFileSync(
        o.out,
        JSON.stringify({
          column,
          sets: sets.length,
          results: results.map((r) => ({
            ...(r.outcome === "write"
              ? {
                  ...r,
                  move: undefined,
                  fields: Object.keys(r.move.to.row),
                  choices: Object.keys(r.move.to.choices).length,
                  bytes: JSON.stringify(r.move.to.row).length,
                }
              : r),
            place: place(live.get(r.id)),
            served: served.has(r.id),
          })),
        })
      );
    return console.log(`given to students today: ${served.size}. Dry run: nothing written`);
  }

  if (!column)
    throw new Error("the migration 20261222202000_explanation_parts.sql is not in the bank");
  sameSealAsSite(o.liveCommit!);
  if (!plans.length) return console.log("nothing to write");
  const dir = o.backup!;
  if (existsSync(dir)) throw new Error(`${dir} is there already: name a new folder`);
  mkdirSync(dir, { recursive: true });
  const backup: Backup = {
    batch: o.batch!,
    at,
    questions: plans.map((p) => ({ before: live.get(p.id)!, move: p.move })),
  };
  writeFileSync(join(dir, BACKUP_FILE), JSON.stringify(backup), { flag: "wx" });
  writeFileSync(join(dir, "ids.txt"), plans.map((p) => p.id).join("\n"));
  readBackup(dir); // it can be read again before the first write
  await carryOut(
    db,
    plans.map((p) => p.move),
    dir,
    false
  );
}

async function main(): Promise<void> {
  const o = parseArgs(process.argv.slice(2));
  await (o.undo ? undo(o) : publish(o));
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
